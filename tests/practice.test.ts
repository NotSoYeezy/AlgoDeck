import { test, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import seed from "../datasets/catalog.json" with { type: "json" };
import curated from "../datasets/neetcode150.json" with { type: "json" };
import sample from "../datasets/sample.json" with { type: "json" };
import { Store } from "../src/database/store.ts";
import { Practice } from "../src/services/practice.ts";
import { IntervalScheduler } from "../src/domain/schedule.ts";
import { day, elapsed, ratings } from "../src/domain/model.ts";
import { stats, dashboardData } from "../src/services/statistics.ts";
import { face, svg } from "../src/rendering/keys.ts";
import { dashboard } from "../src/dashboard/server.ts";
import { kinds } from "../src/actions/catalog.ts";
import { previewSolved } from "../src/domain/import-solved.ts";
import { pool } from "../src/domain/select.ts";

test("solved preview merges cross-site links and skips mismatched or unknown entries", () => {
  const { app } = create();
  const text =
    "1. Two Sum\nhttps://neetcode.io/problems/two-integer-sum/question\nhttps://leetcode.com/problems/contains-duplicate/description/\n#124, 206\n✓ Valid Anagram\n99999\n1. Climbing Stairs\n[ ] House Robber";
  const preview = previewSolved(text, app.state);
  expect(preview).toEqual({
    matches: [1, 217, 124, 206, 242],
    duplicates: 1,
    existing: 0,
    unmatched: ["99999", "1. Climbing Stairs", "[ ] House Robber"],
  });
  expect(app.state.importedSolved).toEqual([]);
  app.changeSolved(preview.matches);
  expect(previewSolved('[1,"two-sum","3Sum"]', app.state)).toMatchObject({
    matches: [15],
    duplicates: 1,
    existing: 1,
  });
  expect(previewSolved("[x] Two Sum", app.state).existing).toBe(1);
  expect(() => previewSolved('[{"id":1,"solved":false}]', app.state)).toThrow();
});
test("imported solves affect only all-time progress and filters", () => {
  const { app } = create();
  app.changeSolved([1, 124]);
  app.changeSolved([1, 124]);
  expect(pool(app.state, { status: "Solved" }, t).map((p) => p.id)).toEqual([
    1, 124,
  ]);
  expect(pool(app.state, { status: "Unsolved" }, t)).toHaveLength(
    seed.length - 2,
  );
  expect(stats(app.state, {}, t)).toMatchObject({
    done: 2,
    streak: 0,
    daily: 0,
    weekMs: 0,
    rate: 0,
    due: 0,
  });
  expect(stats(app.state, { days: 7 }, t).done).toBe(0);
  expect(stats(app.state, { topics: "Trees" }, t).done).toBe(1);
  expect(dashboardData(app.state, t).difficulties.map((d) => d.count)).toEqual([
    1, 0, 1,
  ]);
  expect(() => app.changeSolved([2, 98765])).toThrow();
  expect(app.state.importedSolved).toEqual([1, 124]);
  app.press("random", {}, t);
  app.press("good", {}, t + 1000);
  app.changeSolved([1, 124], true);
  expect(stats(app.state, {}, t + 1000).done).toBe(1);
  expect(app.state.reviews).toHaveLength(1);
});
test("imported solves survive restart and restoration of both backup formats", () => {
  const dir = mkdtempSync(join(tmpdir(), "deck-import-"));
  temp.push(dir);
  const file = join(dir, "test.sqlite");
  const first = create(file);
  first.app.changeSolved([217]);
  const backup = structuredClone(first.app.state);
  first.db.close();
  const { app } = create(file);
  expect(app.state.importedSolved).toEqual([217]);
  app.restore({ ...backup, importedSolved: undefined });
  expect(app.state.importedSolved).toEqual([]);
  app.restore(backup);
  expect(app.state.importedSolved).toEqual([217]);
  expect(() => app.restore({ ...backup, importedSolved: [98765] })).toThrow();
});

const t = Date.parse("2026-03-28T22:59:30Z");
const stores: Store[] = [];
const temp: string[] = [];
function create(path = ":memory:") {
  const db = new Store(path, seed);
  stores.push(db);
  return { db, app: new Practice(db, new IntervalScheduler(), () => 0) };
}
afterEach(() => {
  for (const s of stores.splice(0)) if (s.db.isOpen) s.close();
  for (const path of temp.splice(0))
    rmSync(path, { recursive: true, force: true });
});
test("progress reset keeps imports and preferences across a restart", () => {
  const dir = mkdtempSync(join(tmpdir(), "deck-reset-"));
  temp.push(dir);
  const file = join(dir, "test.sqlite");
  const { db, app } = create(file);
  app.import([...sample, { ...sample[0], id: 98765, slug: "custom-problem" }]);
  app.changeSolved([1, 98765]);
  app.configure({ zone: "Europe/Warsaw", goal: 9, interview: "2027-01-05" });
  app.press("topic", { topic: "Trees" }, t);
  const expected = structuredClone(app.state);
  app.trackTab({ site: "leetcode", slug: "two-sum" }, t);
  app.press("good", {}, t + 1000);
  app.press("pomodoro", {}, t + 2000);
  app.press("mock", {}, t + 3000);
  expect(app.state.reviews).toHaveLength(1);
  expect(app.state.active?.mock).toBeTruthy();
  expect(app.state.pomo).toBeTruthy();
  const backup = JSON.parse(JSON.stringify(app.state));
  app.resetProgress();
  expect(app.state).toEqual(expected);
  db.close();
  const reopened = create(file).app;
  expect(reopened.state).toEqual(expected);
  expect(stats(reopened.state, {}, t + 4000)).toMatchObject({
    done: 2,
    daily: 0,
    streak: 0,
    weekMs: 0,
    due: 0,
  });
  reopened.restore(backup);
  expect(reopened.state).toEqual(backup);
});
test("versioned schema and exact catalog sizes", () => {
  const { db, app } = create();
  expect(db.db.prepare("PRAGMA user_version").get()?.user_version).toBe(2);
  expect(app.state.problems).toHaveLength(2920);
  expect(pool(app.state, { collection: "neetcode150" }, t)).toEqual(curated);
  expect(app.state.problems.find((p) => p.id === 427)?.slug).toBe(
    "construct-quad-tree",
  );
  expect(
    app.state.problems.filter((p) => p.collections.includes("blind75")),
  ).toHaveLength(75);
  expect(new Set(app.state.problems.map((p) => p.slug)).size).toBe(seed.length);
  for (const k of kinds)
    expect(svg(k, face(k, app.state, {}, t))).toContain("<svg");
});
test("random keys and mocks can draw from outside the curated 150", () => {
  const { app } = create();
  const filter = { collection: "extended" };
  const extra = pool(app.state, filter, t);
  expect(extra).toHaveLength(2770);
  expect(app.press("random", { ...filter, start: false }, t)).toContain(
    extra[0]!.slug,
  );
  app.press("mock", { ...filter, distribution: "Easy,Hard" }, t);
  expect(
    app.state.mocks[0]!.ids.map(
      (id) => extra.find((p) => p.id === id)?.difficulty,
    ),
  ).toEqual(["Easy", "Hard"]);
});
test("old databases and backups gain missing IDs once without changing local records", () => {
  const dir = mkdtempSync(join(tmpdir(), "deck-upgrade-"));
  temp.push(dir);
  const file = join(dir, "test.sqlite");
  const old = new Store(file, curated);
  stores.push(old);
  const practice = new Practice(old);
  practice.import([
    { ...sample[0], companies: ["Local"] },
    { ...sample[0], id: 344, slug: "local-custom" },
  ]);
  practice.changeSolved([217]);
  practice.trackTab({ site: "leetcode", slug: "two-sum" }, t);
  practice.press("good", {}, t + 1000);
  const backup = structuredClone(practice.state);
  old.close();
  const { db, app } = create(file);
  const upgraded = app.state;
  expect(upgraded.problems).toHaveLength(seed.length);
  expect(upgraded.problems.find((p) => p.id === 344)?.slug).toBe(
    "local-custom",
  );
  expect(upgraded.problems[0]).toEqual(backup.problems[0]);
  expect(upgraded).toEqual({ ...backup, problems: upgraded.problems });
  app.restore(backup);
  expect(app.state).toEqual(upgraded);
  db.close();
  expect(create(file).app.state).toEqual(upgraded);
});
test("reopen a v1 database and exclude pauses across two restarts", () => {
  const dir = mkdtempSync(join(tmpdir(), "algodeck-"));
  temp.push(dir);
  const file = join(dir, "test.sqlite");
  const first = create(file);
  first.app.press("random", {}, t);
  first.db.db.exec("DROP TABLE mock_sessions; PRAGMA user_version=1");
  first.db.close();
  const second = create(file);
  second.app.press("pause", {}, t + 1000);
  second.db.close();
  const { app } = create(file);
  expect(elapsed(app.state.active!, t + 60000)).toBe(1000);
  app.press("pause", {}, t + 61000);
  app.press("hint", {}, t + 62500);
  expect(app.press("solution", {}, t + 62500)).toMatch(/two-sum\/solutions\//);
  app.press("good", { optimal: "Yes" }, t + 63000);
  expect(app.state.attempts[0]).toMatchObject({
    elapsed: 3000,
    hint: true,
    solution: true,
    optimal: true,
  });
  expect(app.state.reviews[0]?.due).toBe(t + 63000 + 7 * day);
});
test("single active session and idempotent submission including from pause", () => {
  const { app } = create();
  expect(app.press("random", { start: false }, t)).toContain("two-sum");
  expect(app.state.active).toBeNull();
  app.press("start", {}, t);
  expect(() => app.press("next", {}, t)).toThrow("Finish");
  app.press("pause", {}, t + 1000);
  app.press("again", {}, t + 9000);
  expect(() => app.press("good", {}, t + 9000)).toThrow("No session");
  expect(app.state.attempts).toHaveLength(1);
  expect(app.state.attempts[0]?.elapsed).toBe(1000);
});
test.each(ratings)("initial and consecutive %s", (r) => {
  const scheduler = new IntervalScheduler();
  const first = scheduler.next(1, r, t);
  expect(first.interval).toBe({ Again: 1, Hard: 3, Good: 7, Easy: 14 }[r]);
  const second = scheduler.next(1, "Good", first.due, first);
  expect(second.interval).toBeGreaterThan(first.interval);
  expect(second.previous).toBe(first.interval);
  expect(scheduler.next(1, "Again", second.due, second)).toMatchObject({
    interval: 1,
    successes: 0,
    count: 3,
  });
});
test("empty filter leaves state unchanged, imports merge by ID and filters intersect", () => {
  const { app } = create();
  expect(() => app.press("review", {}, t)).toThrow("No reviews");
  expect(() => app.press("random", { topics: "Nope" }, t)).toThrow(
    "No matches",
  );
  expect(app.state.selected).toBeNull();
  app.import(sample.map((p) => ({ ...p, companies: ["Local Co"] })));
  expect(
    app.press(
      "company",
      {
        company: "local co",
        difficulty: "Medium, Hard",
        topics: "DFS,Graphs",
        collection: "starter",
      },
      t,
    ),
  ).toContain("binary-tree-maximum-path-sum");
  app.press("easy", {}, t + 10);
  expect(() =>
    app.press(
      "random",
      { topics: "DFS", collection: "starter", recent: 1 },
      t + 20,
    ),
  ).toThrow();
  expect(() =>
    app.press(
      "random",
      { topics: "DFS", status: "Unsolved", collection: "starter" },
      t + day,
    ),
  ).toThrow();
  expect(
    app.press("random", { status: "Solved", collection: "blind75" }, t + day),
  ).toContain("binary-tree");
});
test("exclude premium by default, select shared topic then clear", () => {
  const { app } = create();
  app.import([{ ...sample[0], premium: true }]);
  expect(
    app.press("random", { difficulty: "Easy", start: false }, t),
  ).not.toContain("two-sum");
  expect(app.press("random", { premium: false, start: false }, t)).toContain(
    "two-sum",
  );
  app.press("topic", { topic: "DP" }, t);
  expect(app.press("random", { start: false }, t)).toContain(
    "longest-palindromic-substring",
  );
  app.press("topic", { topic: "DP" }, t);
  expect(app.state.topic).toBe("");
});
test("failed fallback, overdue priority, weak topics and skipped records", () => {
  const { app } = create();
  app.press("random", {}, t);
  app.press("good", {}, t + 1000);
  app.press("next", {}, t + 7 * day);
  app.press("again", {}, t + 7 * day + 1000);
  expect(app.press("weakest", { start: false }, t + 7 * day + 1001)).toContain(
    "add-two-numbers",
  );
  expect(app.press("review", { start: false }, t + 7 * day + 1001)).toContain(
    "two-sum",
  );
  expect(app.press("review", {}, t + 9 * day)).toContain("add-two-numbers");
  app.press("skip", {}, t + 9 * day);
  expect(app.state.reviews).toHaveLength(2);
  expect(app.state.attempts.at(-1)?.result).toBe("Skipped");
});
test("calendar splits midnight in Warsaw, handles DST and current streak", () => {
  const { app } = create();
  app.configure({ zone: "Europe/Warsaw", goal: 5, interview: "2026-03-30" });
  app.press("random", {}, t - 2000);
  app.press("again", {}, t - 1000);
  app.press("random", {}, t);
  app.press("hard", {}, t + 60000);
  expect(stats(app.state, {}, t + 60000)).toMatchObject({
    today: "2026-03-29",
    streak: 2,
    todayMs: 30000,
    weekMs: 61000,
    daily: 1,
    days: 1,
  });
  app.press("next", {}, t + 60000);
  app.press("easy", {}, t + 23 * 3600000 + 60000);
  expect(stats(app.state, {}, t + 23 * 3600000 + 60000)).toMatchObject({
    today: "2026-03-30",
    streak: 3,
    todayMs: 30000,
  });
  expect(stats(app.state, {}, t + 4 * day).streak).toBe(0);
});
test("mock has distinct problems and blocks assistance and rapid double rating", () => {
  const { app } = create();
  app.press("mock", {}, t);
  expect(new Set(app.state.mocks[0]?.ids).size).toBe(2);
  for (const kind of ["hint", "solution", "pause"] as const)
    expect(() => app.press(kind, {}, t)).toThrow("Mock locked");
  expect(app.press("good", {}, t + 1000)).toContain("leetcode.com");
  expect(() => app.press("good", {}, t + 1100)).toThrow("Next problem");
  app.tick(t + day);
  expect(app.state.active).toBeNull();
  expect(app.state.mocks[0]?.ended).toBe(t + 3600000);
  expect(app.state.attempts.at(-1)?.elapsed).toBe(3599000);
  expect(dashboardData(app.state, t + day).state.mocks).toHaveLength(1);
});
test("pomodoro phase boundaries, pause, sleep and reset", () => {
  const { app } = create();
  app.press(
    "pomodoro",
    { work: 1, short: 1, long: 2, cycles: 2, notify: true },
    t,
  );
  app.press("pomodoro", {}, t + 20000);
  app.tick(t + day);
  expect(app.state.pomo?.remaining).toBe(40000);
  app.press("pomodoro", {}, t + day);
  expect(app.tick(t + day + 40000)).toContain("Short");
  app.tick(t + day + 160000);
  expect(app.state.pomo?.phase).toBe("Long");
  app.tick(t + day + 280000);
  expect(app.state.pomo).toBeNull();
  app.press("pomodoro", {}, t);
  app.press("reset", {}, t);
  expect(app.state.pomo).toBeNull();
});
test("backup roundtrip, invalid imports and duplicate SQL records roll back", () => {
  const { app } = create();
  app.press("random", {}, t);
  app.press("good", {}, t + 1);
  const backup = JSON.parse(JSON.stringify(app.state));
  app.press("next", {}, t + 2);
  app.restore(backup);
  expect(app.state).toEqual(backup);
  expect(() => app.import([{ ...sample[0], slug: "../injected" }])).toThrow();
  expect(() =>
    app.restore({
      ...backup,
      attempts: [...backup.attempts, ...backup.attempts],
    }),
  ).toThrow();
  expect(app.state).toEqual(backup);
});
test("loopback dashboard enforces origin and token on writes", async () => {
  const { app } = create();
  const { url, server } = await dashboard(app);
  try {
    const { nonce } = await (await fetch(url + "/data")).json();
    const send = (origin: string, token: string) =>
      fetch(url + "/import", {
        method: "POST",
        headers: {
          origin,
          "X-AlgoDeck": token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(sample),
      });
    expect((await send("https://example.org", nonce)).status).toBe(403);
    expect((await send(url, "bad")).status).toBe(403);
    expect((await send(url, nonce)).status).toBe(200);
    expect(app.state.problems[0]?.collections).toContain("starter");
  } finally {
    server.close();
  }
});
