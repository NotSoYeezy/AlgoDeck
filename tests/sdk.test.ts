import { test, expect } from "vitest";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { WebSocketServer, type WebSocket } from "ws";
import { pluginId } from "../src/actions/catalog.ts";
test("compiled SDK plugin registers, keeps per-key settings and refreshes Neo and timers", async () => {
  const root = mkdtempSync(join(tmpdir(), "deck-sdk-"));
  const cwd = join(root, pluginId + ".sdPlugin");
  cpSync(pluginId + ".sdPlugin", cwd, { recursive: true });
  const host = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  await once(host, "listening");
  const address = host.address();
  if (typeof address === "string" || !address) throw Error("Missing port");
  const info = {
    application: {
      version: "7.6.0.0",
      language: "en",
      platform: "windows",
      platformVersion: "10.0",
      font: "Arial",
    },
    devices: [
      { id: "device", name: "Neo", type: 9, size: { columns: 4, rows: 2 } },
    ],
    plugin: { uuid: pluginId, version: "0.1.0.0" },
    colors: {},
    devicePixelRatio: 1,
  };
  const messages: {
    event: string;
    context: string;
    payload?: { image?: string; url?: string; metric?: string };
  }[] = [];
  let ws: WebSocket | undefined;
  host.on("connection", (client) => {
    ws = client;
    client.on("message", (raw) => messages.push(JSON.parse(raw.toString())));
  });
  const child = spawn(
    process.env.STREAMDECK_NODE || process.execPath,
    [
      "bin/plugin.mjs",
      "-port",
      String(address.port),
      "-registerEvent",
      "registerPlugin",
      "-pluginUUID",
      pluginId,
      "-info",
      JSON.stringify(info),
    ],
    {
      cwd,
      env: { ...process.env, HOME: root, USERPROFILE: root, APPDATA: root },
    },
  );
  let errors = "";
  child.stderr.on("data", (chunk) => (errors += chunk));
  const closed = once(child, "close");
  function send(event: string, context: string, kind: string, settings = {}) {
    ws!.send(
      JSON.stringify({
        event,
        context,
        action: pluginId + "." + kind,
        device: "device",
        payload: {
          controller: kind === "infobar" ? "Neo" : "Keypad",
          settings,
          coordinates: { column: 0, row: 0 },
          isInMultiAction: false,
        },
      }),
    );
  }
  const icon = (id: string) =>
    Buffer.from(
      messages
        .findLast((m) => m.event === "setImage" && m.context === id)
        ?.payload?.image?.split(",")[1] || "",
      "base64",
    ).toString();
  try {
    await expect
      .poll(() => messages[0]?.event, { timeout: 4000, message: errors })
      .toBe("registerPlugin");
    send("willAppear", "left", "timer", { label: "Left" });
    send("willAppear", "right", "timer", { label: "Right" });
    send("willAppear", "pick", "random", { difficulty: "Easy" });
    send("willAppear", "bar", "infobar");
    send("willAppear", "rate", "good");
    await expect.poll(() => icon("left")).toContain("Left");
    expect(icon("right")).toContain("Right");
    send("keyDown", "pick", "random", { difficulty: "Easy" });
    await expect
      .poll(() => messages.find((m) => m.event === "openUrl")?.payload?.url)
      .toMatch(/^https:\/\/leetcode.com\/problems\//);
    expect(icon("left")).toContain("00:00");
    expect(icon("right")).toContain("00:00");
    expect(messages.some((m) => m.event === "setFeedbackLayout")).toBe(true);
    await expect
      .poll(
        () =>
          messages.findLast((m) => m.event === "setFeedback")?.payload?.metric,
        { timeout: 3500 },
      )
      .toBe("00:01");
    send("willDisappear", "left", "timer");
    send("keyDown", "rate", "good");
    await expect.poll(() => icon("right")).toContain("Idle");
    expect(icon("left")).not.toContain("Idle");
    send("keyDown", "rate", "good");
    await expect
      .poll(() => messages.some((m) => m.event === "showAlert"))
      .toBe(true);
  } catch (e) {
    throw Error(
      String(e) +
        " " +
        errors +
        " " +
        JSON.stringify(messages.map((m) => m.event)),
    );
  } finally {
    child.kill();
    await closed;
    host.close();
    rmSync(root, { recursive: true, force: true });
  }
}, 15000);
