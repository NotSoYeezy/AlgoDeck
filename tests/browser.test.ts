import { test, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import WebSocket from "ws";
import { randomUUID, createHmac } from "node:crypto";
import { parsePairing, problemTab } from "../src/domain/browser.ts";
import { BrowserBridge } from "../src/integrations/browser-bridge.ts";
import { Store } from "../src/database/store.ts";
import { Practice } from "../src/services/practice.ts";
import { aliases } from "../src/domain/import-solved.ts";
import seed from "../datasets/catalog.json" with { type: "json" };

test("only supported HTTPS problem URLs produce a site and a slug", () => {
  for (const bad of [
    "https://leetcode.com.example.org/problems/two-sum/",
    "https://leetcode.com/problemset/",
    "http://neetcode.io/problems/two-sum/",
    "https://leetcode.com/problems/a%2Fb",
    "https://other.invalid/?https://leetcode.com/problems/two-sum/",
    "https://leetcode.com:9123/problems/two-sum/",
    "chrome://settings/",
    undefined,
  ]) {
    expect(problemTab(bad)).toBeNull();
  }
  expect(
    problemTab(
      "https://www.leetcode.com/problems/two-sum/description/?token=foo#code",
    ),
  ).toEqual({ site: "leetcode", slug: "two-sum" });
  expect(
    problemTab(
      "https://neetcode.io/problems/eating-bananas/question?list=neetcode150",
    ),
  ).toEqual({ site: "neetcode", slug: "eating-bananas" });
  expect(() => parsePairing("70000." + randomUUID())).toThrow();
});
test("track aliases, retain the active session and require real metadata for unknown tasks", () => {
  const db = new Store(":memory:", seed);
  try {
    const practice = new Practice(db);
    for (const slug of Object.values(aliases))
      expect(seed.some((p) => p.slug === slug)).toBe(true);
    expect(
      practice.trackTab({ site: "neetcode", slug: "eating-bananas" }, 100),
    ).toBe(true);
    expect(practice.state.active?.problem).toBe(875);
    expect(() =>
      practice.trackTab({ site: "leetcode", slug: "two-sum" }),
    ).toThrow("Finish first");
    expect(practice.state.active?.started).toBe(100);
    practice.press("good", {}, 10100);
    expect(practice.state.attempts[0]?.elapsed).toBe(10000);
    const tab = { site: "neetcode", slug: "example-task" } as const;
    expect(practice.trackTab(tab)).toBe(false);
    expect(practice.state.active).toBeNull();
    const p = {
      id: 99990,
      slug: "example-problem",
      title: "Example Problem",
      neetcodeSlug: tab.slug,
      topics: [],
      difficulty: "Easy",
      collections: ["browser"],
      premium: false,
    };
    expect(() => practice.addAndTrack({ ...p, id: 1 })).toThrow();
    practice.addAndTrack(p, 20100);
    expect(practice.state.active?.problem).toBe(p.id);
    practice.press("skip", {}, 30100);
    expect(practice.trackTab(tab)).toBe(true);
    expect(practice.state.active?.problem).toBe(p.id);
  } finally {
    db.close();
  }
});
test("browser bridge requires an extension origin, authenticates on restart, rejects unsolicited replies and revokes pairing", async () => {
  const root = mkdtempSync(join(tmpdir(), "algodeck-bridge-"));
  const path = join(root, "pair");
  const bridge = new BrowserBridge(path);
  try {
    await bridge.resume();
    expect(bridge.status).toBe("Not paired");
    const { port, secret } = parsePairing(await bridge.pair());
    const endpoint = "ws://127.0.0.1:" + port + "/algodeck";
    const rejected = new WebSocket(endpoint, { origin: "http://example.org" });
    const [error] = await once(rejected, "error");
    expect(error.message).toMatch(/401/);
    const connect = async (key: string) => {
      const ws = new WebSocket(endpoint, {
        origin: "chrome-extension://" + "a".repeat(32),
      });
      const [hello] = await once(ws, "message");
      const { nonce } = JSON.parse(hello.toString());
      const challenge = randomUUID();
      const proof = createHmac("sha256", key)
        .update("browser:" + nonce + ":" + challenge)
        .digest("hex");
      ws.send(JSON.stringify({ challenge, proof }));
      return ws;
    };
    const bad = await connect(randomUUID());
    expect((await once(bad, "close"))[0]).toBe(1008);
    bridge.close();
    await bridge.resume();
    const ws = await connect(secret);
    await once(ws, "message");
    expect(bridge.status).toBe("Connected");
    const tab = { site: "leetcode", slug: "two-sum" };
    ws.send(JSON.stringify({ id: randomUUID(), tab }));
    const incoming = once(ws, "message");
    const response = bridge.current();
    await expect(bridge.current()).rejects.toThrow("Please wait");
    const id = JSON.parse((await incoming)[0].toString()).id;
    ws.send(JSON.stringify({ id, tab }));
    await expect(response).resolves.toEqual(tab);
    const second = bridge.current();
    bridge.unpair();
    await expect(second).rejects.toThrow("Disconnected");
    await bridge.resume();
    expect(bridge.status).toBe("Not paired");
  } finally {
    bridge.close();
    rmSync(root, { recursive: true, force: true });
  }
});
