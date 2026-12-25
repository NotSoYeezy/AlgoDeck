import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { once } from "node:events";
import { WebSocketServer, WebSocket } from "ws";
import { z } from "zod";
import { parsePairing, type ProblemTab } from "../domain/browser.ts";

const result = z.object({
  id: z.uuid(),
  tab: z
    .object({
      site: z.enum(["leetcode", "neetcode"]),
      slug: z
        .string()
        .max(200)
        .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    })
    .nullable(),
});
type Pending = {
  id: string;
  timer: NodeJS.Timeout;
  resolve: (tab: ProblemTab) => void;
  reject: (e: Error) => void;
};

// Pairing is opt-in. The per-installation port and secret are kept outside
// practice exports. Only correlated replies to physical key requests are used.
export class BrowserBridge {
  private file: string;
  private server?: WebSocketServer;
  private client?: WebSocket;
  private pending?: Pending;
  private busy = false;
  private failed = false;
  constructor(file: string) {
    this.file = file;
  }
  get status() {
    return this.client?.readyState === WebSocket.OPEN
      ? "Connected"
      : this.failed
        ? "Pair again"
        : this.server
          ? "Waiting for extension"
          : "Not paired";
  }
  async resume() {
    if (!existsSync(this.file)) return;
    try {
      const { port, secret } = parsePairing(readFileSync(this.file, "utf8"));
      await this.listen(port, secret);
    } catch {
      this.failed = true;
    }
  }
  async pair() {
    if (this.busy) throw Error("Pairing in progress");
    this.busy = true;
    try {
      this.close();
      const secret = randomUUID();
      const port = await this.listen(0, secret);
      const code = port + "." + secret;
      writeFileSync(this.file, code, { mode: 0o600 });
      return code;
    } catch (e) {
      this.close();
      this.failed = true;
      throw e;
    } finally {
      this.busy = false;
    }
  }
  unpair() {
    if (this.busy) throw Error("Pairing in progress");
    this.close();
    rmSync(this.file, { force: true });
    this.failed = false;
  }
  private async listen(port: number, secret: string) {
    const server = new WebSocketServer({
      host: "127.0.0.1",
      port,
      path: "/algodeck",
      maxPayload: 1024,
      perMessageDeflate: false,
      verifyClient: ({
        origin,
        req,
      }: {
        origin: string;
        req: import("node:http").IncomingMessage;
      }) =>
        /^chrome-extension:\/\/[a-p]{32}$/.test(origin) &&
        req.headers.host === "127.0.0.1:" + req.socket.localPort,
    });
    server.on("connection", (ws) => this.accept(ws, secret));
    await once(server, "listening");
    server.on("error", () => {
      this.failed = true;
    });
    const address = server.address();
    if (!address || typeof address === "string") throw Error("No browser port");
    this.server = server;
    this.failed = false;
    return address.port;
  }
  private accept(ws: WebSocket, secret: string) {
    const nonce = randomUUID();
    const timeout = setTimeout(() => ws.terminate(), 5000);
    let heartbeat: NodeJS.Timeout | undefined;
    let alive = true;
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      clearTimeout(timeout);
      clearInterval(heartbeat);
      if (this.client === ws) {
        this.client = undefined;
        this.fail("Disconnected");
      }
    });
    ws.on("message", (raw) => {
      try {
        if (this.client !== ws) {
          const { challenge, proof } = z
            .object({
              challenge: z.uuid(),
              proof: z.string().regex(/^[0-9a-f]{64}$/),
            })
            .parse(JSON.parse(raw.toString()));
          const mac = (role: string) =>
            createHmac("sha256", secret)
              .update(role + ":" + nonce + ":" + challenge)
              .digest();
          if (
            !timingSafeEqual(mac("browser"), Buffer.from(proof, "hex")) ||
            this.client
          ) {
            ws.close(1008);
            return;
          }
          this.client = ws;
          clearTimeout(timeout);
          ws.send(JSON.stringify({ proof: mac("plugin").toString("hex") }));
          heartbeat = setInterval(() => {
            if (!alive) {
              ws.terminate();
              return;
            }
            alive = false;
            if (ws.readyState === WebSocket.OPEN) ws.send("ping");
          }, 20000);
          return;
        }
        if (raw.toString() === "pong") {
          alive = true;
          return;
        }
        const { id, tab } = result.parse(JSON.parse(raw.toString()));
        if (this.pending?.id !== id) return;
        if (!tab) {
          this.fail("No problem");
          return;
        }
        clearTimeout(this.pending.timer);
        this.pending.resolve(tab);
        this.pending = undefined;
      } catch {
        ws.close(1008);
      }
    });
    ws.send(JSON.stringify({ nonce }));
  }
  private fail(message: string) {
    if (!this.pending) return;
    clearTimeout(this.pending.timer);
    this.pending.reject(Error(message));
    this.pending = undefined;
  }
  current(): Promise<ProblemTab> {
    const ws = this.client;
    if (!ws || ws.readyState !== WebSocket.OPEN)
      return Promise.reject(Error("Pair browser"));
    if (this.pending) return Promise.reject(Error("Please wait"));
    return new Promise((resolve, reject) => {
      const id = randomUUID();
      this.pending = {
        id,
        resolve,
        reject,
        timer: setTimeout(() => {
          this.fail("No response");
          ws.terminate();
        }, 3500),
      };
      ws.send(JSON.stringify({ id }));
    });
  }
  close() {
    this.fail("Disconnected");
    this.client = undefined;
    for (const ws of this.server?.clients ?? []) ws.terminate();
    this.server?.close();
    this.server = undefined;
  }
}
