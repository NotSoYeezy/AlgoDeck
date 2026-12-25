import { chromium } from "playwright-core";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { WebSocketServer } from "ws";
import { Store } from "../src/database/store.ts";
import { Practice } from "../src/services/practice.ts";
import { dashboard } from "../src/dashboard/server.ts";
import { pluginId } from "../src/actions/catalog.ts";
import seed from "../datasets/catalog.json" with { type: "json" };
const root = pluginId + ".sdPlugin";
mkdirSync(".preview", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const db = new Store(":memory:", seed);
const app = new Practice(db);
const { server, url } = await dashboard(app, root + "/dashboard");
const host = new WebSocketServer({ host: "127.0.0.1", port: 0 });
try {
  await once(host, "listening");
  const address = host.address();
  if (typeof address === "string" || !address) throw Error("Missing port");
  const page = await browser.newPage({
    viewport: { width: 1366, height: 960 },
  });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto(url);
  await page.getByText("Local session").waitFor();
  await page.screenshot({ path: ".preview/overview.png" });
  await page.getByRole("link", { name: "Library" }).click();
  await page.getByText("1–100 of 2920").waitFor();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByText("101–200 of 2920").waitFor();
  const search = page.getByLabel("Search problems");
  await search.fill("reverse-string");
  await page.getByText("#344 · Reverse String", { exact: true }).waitFor();
  await search.clear();
  await page.getByText("1–100 of 2920").waitFor();
  await page.screenshot({ path: ".preview/neetcode.png" });
  // Test cross-origin pairing without a live account or external requests.
  const practiceURL = "https://neetcode.io/practice/practice/neetcode150";
  const neetcode = seed.filter((p) => p.collections.includes("neetcode150"));
  const rows = neetcode
    .map(
      (p, i) => `<tr>
    <td class="status-col"><button class="neeter-status-toggle" aria-pressed="${i === 0 || i === 2}"></button></td>
    <td><button aria-pressed="true" aria-label="Saved"></button></td>
    <td class="problem-col"><a href="https://leetcode.com/problems/${p.slug}/">${p.title}</a></td></tr>`,
    )
    .join("");
  await page.context().route(practiceURL, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<button class="practice-hero-stat-card" aria-label="Show solved problems" aria-description="2/150"></button>
    <button class="progress-accordion__header" aria-expanded="false" onclick="this.setAttribute('aria-expanded',String(table.hidden));table.hidden=!table.hidden">Topic</button>
    <table hidden id="table">${rows}</table>`,
    }),
  );
  const bookmark = await page.locator("#nc-bookmark").getAttribute("href");
  assert.ok(bookmark?.startsWith("javascript:"));
  const popup = page.waitForEvent("popup");
  await page.locator("#nc-open").click();
  const listTab = await popup;
  await listTab.waitForLoadState();
  listTab.on("dialog", (dialog) => dialog.dismiss());
  await listTab.evaluate(
    decodeURIComponent(bookmark!.slice("javascript:".length)),
  );
  await page
    .getByText("2 solved on NeetCode. Review the matches below.")
    .waitFor();
  assert.equal(
    await listTab
      .locator(".progress-accordion__header")
      .getAttribute("aria-expanded"),
    "false",
  );
  assert.equal(await page.locator("#matches input:checked").count(), 2);
  assert.deepEqual(app.state.importedSolved, []);
  await page.getByText("Mark 2 as solved").click();
  await page.getByText("2 imported · 2 solved overall").waitFor();
  assert.deepEqual(app.state.importedSolved, [
    neetcode[0]!.id,
    neetcode[2]!.id,
  ]);
  await listTab.close();
  app.changeSolved(app.state.importedSolved, true);
  await page.getByText("0 imported · 0 solved overall").waitFor();
  await page
    .getByLabel("Solved problems")
    .fill(
      "1. Two Sum\nhttps://neetcode.io/problems/duplicate-integer/question\n1\n99999",
    );
  await page.getByText("Preview matches").click();
  await page
    .getByText("2 new · 0 already solved · 1 duplicate · 1 unmatched")
    .waitFor();
  await page.screenshot({ path: ".preview/import.png" });
  await page.getByRole("checkbox", { name: "#1 · Two Sum" }).uncheck();
  await page.getByText("Mark 1 as solved").click();
  await page.getByText("1 imported · 1 solved overall").waitFor();
  assert.deepEqual(app.state.importedSolved, [217]);
  await search.fill("contains-duplicate");
  await page.getByText("Undo import").click();
  await search.clear();
  await page.getByText("0 imported · 0 solved overall").waitFor();
  assert.equal(app.state.attempts.length, 0);
  await page.getByLabel("Daily goal").fill("8");
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/preferences")),
    page.getByText("Save settings").click(),
  ]);
  assert.equal(app.state.preferences.goal, 8);
  const upload = page.waitForEvent("filechooser");
  await page.getByText("Import JSON").click();
  await (await upload).setFiles("datasets/sample.json");
  await page.getByText("starter · 5").waitFor();
  const reset = page.getByRole("button", { name: "Reset progress" });
  assert.ok(await reset.isDisabled());
  app.changeSolved([217]);
  await page.getByText("1 imported · 1 solved overall").waitFor();
  assert.ok(await reset.isDisabled());
  app.trackTab({ site: "leetcode", slug: "two-sum" });
  app.press("good");
  await page.getByRole("link", { name: "History" }).click();
  await page.getByText("Good", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Library" }).click();
  await page.getByText("1 imported · 2 solved overall").waitFor();
  page.once("dialog", (dialog) => dialog.dismiss());
  await reset.click();
  assert.equal(app.state.attempts.length, 1);
  page.once("dialog", (dialog) => dialog.accept());
  await reset.click();
  await page.getByText("Progress reset. Imports kept.").waitFor();
  await page.getByText("1 imported · 1 solved overall").waitFor();
  await page.getByText("starter · 5").waitFor();
  assert.ok(await reset.isDisabled());
  assert.equal(app.state.attempts.length, 0);
  assert.equal(app.state.preferences.goal, 8);
  assert.deepEqual(app.state.importedSolved, [217]);
  await page.getByRole("link", { name: "Overview" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: ".preview/mobile.png" });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  const messages: { event: string; payload?: { topics?: string } }[] = [];
  host.on("connection", (client) =>
    client.on("message", (raw) => messages.push(JSON.parse(raw.toString()))),
  );
  await page.goto(pathToFileURL(resolve(root, "ui/index.html")).href);
  await page.evaluate(
    ({ port, action }) => {
      const w = window as unknown as Window & {
        connectElgatoStreamDeckSocket: (...args: string[]) => void;
      };
      w.connectElgatoStreamDeckSocket(
        port,
        "ctx",
        "registerPropertyInspector",
        "{}",
        JSON.stringify({
          action,
          payload: { settings: { difficulty: "Hard" } },
        }),
      );
    },
    { port: String(address.port), action: pluginId + ".random" },
  );
  await page.getByLabel("Topics").fill("Trees, DP");
  await page.getByLabel("Topics").press("Tab");
  await page.screenshot({ path: ".preview/inspector.png" });
  assert.equal(messages[0]?.event, "registerPropertyInspector");
  assert.equal(messages.at(-1)?.payload?.topics, "Trees, DP");
  assert.deepEqual(errors, []);
  console.log("Dashboard and inspector passed");
} finally {
  await browser.close();
  host.close();
  server.close();
  db.close();
}
