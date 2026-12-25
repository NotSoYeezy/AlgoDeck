import { parsePairing, problemTab } from "../src/domain/browser.ts";
let connection: WebSocket | undefined;
let state = "Not paired";
let generation = 0;
function status(message: string) {
  state = message;
  void chrome.action.setBadgeText({
    text: message === "Connected" ? "ON" : "",
  });
  void chrome.action.setBadgeBackgroundColor({ color: "#56dbac" });
}
async function connect(reset = false) {
  if (reset) {
    connection?.close();
    connection = undefined;
  }
  if (connection && connection.readyState <= WebSocket.OPEN) return;
  const token = ++generation;
  const { code } = await chrome.storage.local.get("code");
  if (token !== generation) return;
  if (typeof code !== "string") {
    status("Not paired");
    return;
  }
  const { port, secret } = parsePairing(code);
  status("Connecting");
  const ws = new WebSocket("ws://127.0.0.1:" + port + "/algodeck");
  connection = ws;
  let expected: string | undefined;
  let paired = false;
  const deadline = setTimeout(() => ws.close(), 5000);
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  ws.onclose = (event) => {
    clearTimeout(deadline);
    clearTimeout(watchdog);
    if (connection !== ws) return;
    connection = undefined;
    status(
      event.code === 1008 ? "Check code or other browser" : "Disconnected",
    );
  };
  ws.onmessage = async ({ data }) => {
    if (connection !== ws) return;
    try {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => ws.close(), 50000);
      if (data === "ping" && paired) {
        ws.send("pong");
        return;
      }
      const msg = JSON.parse(data);
      if (!paired) {
        if (!expected) {
          if (
            typeof msg.nonce !== "string" ||
            !/^[a-f0-9-]{36}$/.test(msg.nonce)
          )
            throw Error();
          const challenge = crypto.randomUUID();
          const utf8 = new TextEncoder();
          const key = await crypto.subtle.importKey(
            "raw",
            utf8.encode(secret),
            { name: "HMAC", hash: "SHA-256" },
            false,
            ["sign"],
          );
          async function mac(role: string) {
            const bytes = await crypto.subtle.sign(
              "HMAC",
              key,
              utf8.encode(role + ":" + msg.nonce + ":" + challenge),
            );
            return Array.from(new Uint8Array(bytes), (b) =>
              b.toString(16).padStart(2, "0"),
            ).join("");
          }
          expected = await mac("plugin");
          ws.send(JSON.stringify({ challenge, proof: await mac("browser") }));
          return;
        }
        if (msg.proof !== expected) throw Error();
        clearTimeout(deadline);
        paired = true;
        status("Connected");
        return;
      }
      if (typeof msg.id !== "string" || !/^[a-f0-9-]{36}$/.test(msg.id))
        throw Error();
      const [active] = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true,
      });
      const tab =
        active && !active.incognito && !active.pendingUrl
          ? problemTab(active.url)
          : null;
      if (ws === connection) ws.send(JSON.stringify({ id: msg.id, tab }));
    } catch {
      ws.close();
    }
  };
}
const alarm = "algodeck-reconnect";
async function start() {
  if (!(await chrome.alarms.get(alarm)))
    await chrome.alarms.create(alarm, { periodInMinutes: 0.5 });
  await connect();
}
chrome.runtime.onInstalled.addListener(() => void start());
chrome.runtime.onStartup.addListener(() => void start());
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === alarm) void connect();
});
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  async function handle() {
    if (message.type === "pair") {
      parsePairing(message.code);
      await chrome.storage.local.set({ code: message.code });
      await connect(true);
    } else if (message.type === "forget") {
      await chrome.storage.local.remove("code");
      await connect(true);
    } else if (message.type === "retry") await connect();
    return state;
  }
  void handle().then(reply, () => reply("Invalid pairing code"));
  return true;
});
void start();
