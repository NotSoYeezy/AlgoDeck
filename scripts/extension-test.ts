import { chromium } from "playwright-core";
import { WebSocketServer, type WebSocket } from "ws";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { cpSync, rmSync, mkdtempSync } from "node:fs";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { pluginId } from "../src/actions/catalog.ts";

const root = mkdtempSync(join(tmpdir(), "deck-extension-"));
const path = resolve("dist/algodeck-browser");
const cwd = join(root, pluginId + ".sdPlugin");
cpSync(pluginId + ".sdPlugin", cwd, { recursive: true });
const host = new WebSocketServer({ host: "127.0.0.1", port: 0 });
await once(host, "listening");
const address = host.address();
if (!address || typeof address === "string") throw Error("No port");
const info = {
  application: {
    version: "7.6.0.0",
    language: "en",
    platform: "windows",
    platformVersion: "10.0",
    font: "Arial",
  },
  devices: [{ id: "neo", type: 9, name: "Neo", size: { columns: 4, rows: 2 } }],
  plugin: { uuid: pluginId, version: "0.4.0.0" },
  colors: {},
  devicePixelRatio: 1,
};
let ws: WebSocket | undefined;
const urls: string[] = [];
let icon = "";
host.on("connection", (client) => {
  ws = client;
  client.on("message", (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.event === "openUrl") urls.push(m.payload.url);
    if (m.event === "setImage" && m.context === "track")
      icon = Buffer.from(m.payload.image.split(",")[1], "base64").toString();
  });
});
const child = spawn(
  process.env.STREAMDECK_NODE || process.execPath,
  [
    "bin/plugin.mjs",
    "-port",
    String(address.port),
    "-pluginUUID",
    pluginId,
    "-registerEvent",
    "registerPlugin",
    "-info",
    JSON.stringify(info),
  ],
  {
    cwd,
    env: { ...process.env, HOME: root, APPDATA: root, USERPROFILE: root },
  },
);
child.stderr.on("data", (s) => console.log(s.toString()));
const closed = once(child, "close");
async function wait(condition: () => boolean, label: string) {
  for (let i = 0; i < 120; i++) {
    if (condition()) return;
    await delay(75);
  }
  throw Error("Timed out: " + label + " " + icon.slice(-390));
}
function send(event: string, kind = "track") {
  ws!.send(
    JSON.stringify({
      event,
      context: kind,
      action: pluginId + "." + kind,
      device: "neo",
      payload: {
        controller: "Keypad",
        isInMultiAction: false,
        settings: {},
        coordinates: { column: 0, row: 0 },
      },
    }),
  );
}
const browser = await chromium
  .launchPersistentContext(join(root, "profile"), {
    channel: "chromium",
    headless: true,
    args: ["--disable-extensions-except=" + path, "--load-extension=" + path],
  })
  .catch(async (e) => {
    child.kill();
    await closed;
    host.close();
    rmSync(root, { recursive: true, force: true });
    throw e;
  });
try {
  browser.setDefaultTimeout(7500);
  const worker =
    browser.serviceWorkers()[0] ??
    (await browser.waitForEvent("serviceworker"));
  const extensionBase = worker.url().split("/worker.js")[0];
  await wait(() => !!ws, "plugin");
  for (const kind of ["track", "good"]) send("willAppear", kind);
  send("keyDown");
  await wait(() => urls.length === 1, "pair link");
  const dashboard = await browser.newPage();
  await dashboard.goto(urls[0]!);
  await dashboard.getByText("Generate code").click();
  await dashboard.getByLabel("Browser pairing code").waitFor();
  const code = await dashboard.getByLabel("Browser pairing code").inputValue();
  assert.ok(code.length > 36, "No pairing code");
  const popup = await browser.newPage();
  await popup.goto(extensionBase + "/popup.html");
  await popup.getByLabel("Pairing code", { exact: true }).fill(code);
  await popup.getByText("Pair browser").click();
  await popup
    .getByText("Connected", { exact: true })
    .waitFor()
    .catch(async (e) => {
      console.log(
        await popup.locator("body").innerText(),
        await dashboard.locator("#browser-status").innerText(),
      );
      throw e;
    });
  assert.equal(
    await popup.getByText("Reconnect", { exact: true }).isVisible(),
    false,
  );
  await popup.screenshot({
    path: ".preview/companion.png",
    clip: { x: 0, y: 0, width: 318, height: 340 },
  });
  await popup.close();
  await dashboard.close();
  const site = await browser.newPage();
  // Fulfill all site requests locally. No LeetCode or NeetCode account is involved.
  await site.route("https://**/*", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>Offline tab</title>",
    }),
  );
  const first =
    "https://neetcode.io/problems/two-integer-sum/question?list=neetcode150";
  await site.goto(first);
  await site.bringToFront();
  if (process.env.CHECK_IDLE) await delay(35000);
  send("keyDown");
  await wait(() => icon.includes("LC 1<"), "NeetCode");
  assert.equal(urls.length, 1);
  send("keyDown", "good");
  await wait(() => icon.includes("Track tab"), "rated");
  await site.goto("https://example.com/problems/two-sum/");
  send("keyDown");
  await wait(() => icon.includes("No problem"), "unsupported host");
  await site.goto(
    "https://leetcode.com/problems/contains-duplicate/description/?ignored=x",
  );
  send("keyDown");
  await wait(() => icon.includes("LC 217<"), "LeetCode");
  send("keyDown", "good");
  await wait(() => icon.includes("Track tab"), "rated");
  await site.goto("https://leetcode.com/problems/reverse-string/");
  send("keyDown");
  await wait(() => icon.includes("LC 344<"), "extended catalog");
  send("keyDown", "good");
  await wait(() => icon.includes("Track tab"), "rated");
  await site.goto("https://leetcode.com/problems/example-new-problem/");
  send("keyDown");
  await wait(() => urls.length === 2, "metadata form");
  const form = await browser.newPage();
  await form.goto(urls[1]!);
  await form.getByLabel("LeetCode ID").fill("9999");
  await form.locator("#track-form select").selectOption("Easy");
  await form.getByText("Save & start").click();
  await wait(() => icon.includes("LC 9999<"), "new problem");
  const data = await (
    await form.request.get(new URL("/data", urls[0]).href)
  ).json();
  assert.deepEqual(
    data.state.attempts.map((a: { problem: number }) => a.problem),
    [1, 217, 344],
  );
  assert.equal(data.state.active.problem, 9999);
  assert.equal(JSON.stringify(data).includes(code), false);
  form.on("dialog", (dialog) => dialog.accept());
  await form.getByText("Disconnect browser").click();
  await form.getByText("Not paired", { exact: true }).waitFor();
  console.log(
    "Paired extension, SDK key, closed dashboard, both websites, unsupported tab, rating and new problem passed",
  );
} finally {
  child.kill();
  await closed;
  host.close();
  await browser.close();
  rmSync(root, { recursive: true, force: true });
}
