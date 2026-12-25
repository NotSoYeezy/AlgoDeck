import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { once } from "node:events";
import { ZodError } from "zod";
import type { Practice } from "../services/practice.ts";
import type { BrowserBridge } from "../integrations/browser-bridge.ts";
import { dashboardData } from "../services/statistics.ts";
export async function dashboard(
  app: Practice,
  root = join(process.cwd(), "dashboard"),
  bridge?: BrowserBridge,
) {
  const nonce = randomUUID();
  const files = new Map([
    ["/", ["text/html", "index.html"]],
    ["/style.css", ["text/css", "style.css"]],
    ["/client.js", ["text/javascript", "client.js"]],
  ]);
  let url = "";
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Referrer-Policy", "no-referrer");
    function json(status: number, value: unknown) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    }
    const route = req.url || "";
    if (
      "http://" + req.headers.host !== url ||
      (req.headers.origin && req.headers.origin !== url)
    )
      return json(403, "Forbidden");
    try {
      if (req.method === "GET") {
        const file = files.get(route);
        if (file) {
          const content = readFileSync(join(root, file[1]!));
          res.writeHead(200, { "Content-Type": file[0] + "; charset=utf-8" });
          res.end(content);
          return;
        }
        if (route === "/data")
          return json(200, {
            nonce,
            browser: bridge?.status,
            ...dashboardData(app.state, Date.now()),
          });
        if (route === "/browser" && bridge) return json(200, bridge.status);
        if (route === "/events") {
          res.writeHead(200, { "Content-Type": "text/event-stream" });
          res.write(": connected\n\n");
          const off = app.subscribe(() => res.write("data: changed\n\n"));
          res.on("close", off);
          return;
        }
        return json(404, "Unknown resource");
      }
      if (
        req.method !== "POST" ||
        req.headers.origin !== url ||
        req.headers["x-algodeck"] !== nonce ||
        req.headers["content-type"] !== "application/json"
      )
        return json(403, "Forbidden");
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 16 * 1024 * 1024) return json(413, "Import exceeds 16 MiB");
        chunks.push(chunk);
      }
      const value: unknown = JSON.parse(Buffer.concat(chunks).toString());
      if (route === "/pair" && bridge) return json(200, await bridge.pair());
      if (route === "/unpair" && bridge) bridge.unpair();
      else if (route === "/track") app.addAndTrack(value);
      else if (route === "/import") app.import(value);
      else if (route === "/solved") app.changeSolved(value);
      else if (route === "/unmark") app.changeSolved(value, true);
      else if (route === "/restore") app.restore(value);
      else if (route === "/reset-progress" && value === "reset-progress")
        app.resetProgress();
      else if (route === "/preferences") app.configure(value);
      else if (route === "/remove" && typeof value === "string")
        app.removeCollection(value);
      else return json(404, "Unknown operation");
      json(200, true);
    } catch (e) {
      json(
        400,
        e instanceof ZodError
          ? e.issues[0]?.message
          : e instanceof Error
            ? e.message
            : "Invalid request",
      );
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("Dashboard unavailable");
  url = "http://127.0.0.1:" + address.port;
  return { url, server };
}
