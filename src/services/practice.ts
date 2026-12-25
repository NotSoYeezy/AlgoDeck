import { randomUUID } from "node:crypto";
import {
  bounded,
  checkBackup,
  dataset,
  elapsed,
  preferences,
  problem,
  ratings,
  solvedIds,
  type Attempt,
  type Rating,
  type Session,
  type Settings,
  type State,
} from "../domain/model.ts";
import { choose, mockSet, solved } from "../domain/select.ts";
import { advance, toggle } from "../domain/pomodoro.ts";
import { IntervalScheduler, type ReviewScheduler } from "../domain/schedule.ts";
import { isSelector, type Kind } from "../actions/catalog.ts";
import type { SaveMode, Store } from "../database/store.ts";
import type { ProblemTab } from "../domain/browser.ts";
import { aliases } from "../domain/import-solved.ts";

function start(problem: number, now: number, mock?: string): Session {
  return {
    uid: randomUUID(),
    problem,
    started: now,
    since: now,
    spans: [],
    hint: false,
    solution: false,
    mock,
  };
}
function pause(a: Session, now: number): Session {
  return a.since === null
    ? a
    : {
        ...a,
        spans: [...a.spans, [a.since, Math.max(now, a.since)]],
        since: null,
      };
}
export const liveMock = (s: State) =>
  s.active?.mock ? s.mocks.at(-1) : undefined;
export class Practice {
  private store: Store;
  private scheduler: ReviewScheduler;
  private rng: () => number;
  private listeners = new Set<() => void>();
  constructor(
    store: Store,
    scheduler: ReviewScheduler = new IntervalScheduler(),
    rng = Math.random,
  ) {
    this.store = store;
    this.scheduler = scheduler;
    this.rng = rng;
  }
  get state() {
    return this.store.state;
  }
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private update(change: Partial<State>, mode?: SaveMode) {
    this.store.save({ ...this.state, ...change }, mode);
    for (const fn of this.listeners) fn();
  }
  changeSolved(raw: unknown, remove = false) {
    const ids = solvedIds.parse(raw);
    const known = new Set(this.state.problems.map((p) => p.id));
    if (ids.some((id) => !known.has(id)))
      throw Error("Unknown problem ID. Refresh and preview again.");
    const done = solved(this.state);
    const imported = new Set(this.state.importedSolved);
    for (const id of ids) {
      if (remove) imported.delete(id);
      else if (!done.has(id)) imported.add(id);
    }
    if (imported.size !== this.state.importedSolved.length)
      this.update({ importedSolved: [...imported] });
  }
  import(raw: unknown) {
    const rows = dataset.parse(raw);
    const map = new Map(this.state.problems.map((p) => [p.id, p]));
    for (const row of rows) {
      const old = map.get(row.id);
      if (old && old.slug !== row.slug)
        throw Error("Slug conflict for ID " + row.id);
      map.set(row.id, {
        neetcodeSlug: old?.neetcodeSlug,
        ...row,
        collections: [
          ...new Set([...(old?.collections ?? []), ...row.collections]),
        ],
        companies: [...new Set([...(old?.companies ?? []), ...row.companies])],
      });
    }
    this.update({
      problems: dataset.parse([...map.values()].sort((a, b) => a.id - b.id)),
    });
  }
  removeCollection(name: string) {
    this.update({
      problems: this.state.problems.map((p) => ({
        ...p,
        collections: p.collections.filter((n) => n !== name),
      })),
    });
  }
  configure(raw: unknown) {
    this.update({ preferences: preferences.parse(raw) });
  }
  restore(raw: unknown) {
    this.update(checkBackup(raw), "replace");
  }
  resetProgress() {
    this.update(
      {
        attempts: [],
        reviews: [],
        mocks: [],
        selected: null,
        active: null,
        pomo: null,
      },
      "reset-progress",
    );
  }
  trackTab(tab: ProblemTab, now = Date.now()) {
    if (this.state.active) throw Error("Finish first");
    const slug =
      tab.site === "neetcode" && Object.hasOwn(aliases, tab.slug)
        ? aliases[tab.slug]
        : tab.slug;
    const options = this.state.problems.filter(
      (p) =>
        p.slug === slug ||
        (tab.site === "neetcode" && p.neetcodeSlug === tab.slug),
    );
    if (options.length > 1) throw Error("Ambiguous ID");
    const p = options[0];
    if (!p) return false;
    this.update({ selected: p.id, active: start(p.id, now) });
    return true;
  }
  addAndTrack(raw: unknown, now = Date.now()) {
    if (this.state.active) throw Error("Finish the current session first");
    const p = problem.parse(raw);
    if (
      this.state.problems.some(
        (old) =>
          old.id === p.id ||
          old.slug === p.slug ||
          (p.neetcodeSlug &&
            (old.neetcodeSlug === p.neetcodeSlug ||
              old.slug === p.neetcodeSlug)),
      )
    )
      throw Error("Problem already in library. Check the ID and slug.");
    const problems = dataset.parse(
      [...this.state.problems, p].sort((a, b) => a.id - b.id),
    );
    this.update({ problems, selected: p.id, active: start(p.id, now) });
  }
  url(id: number, solution = false) {
    const p = this.state.problems.find((p) => p.id === id);
    if (!p) throw Error("No problem");
    return (
      "https://leetcode.com/problems/" +
      p.slug +
      (solution ? "/solutions/" : "/")
    );
  }
  tick(now: number) {
    const m = liveMock(this.state);
    if (m && now >= m.deadline) this.finish("Skipped", {}, m.deadline, true);
    const p = this.state.pomo;
    if (p) {
      const next = advance(p, now);
      if (next !== p) {
        this.update({ pomo: next });
        if (p.notify)
          return next
            ? next.phase + " · cycle " + next.cycle
            : "Focus set complete";
      }
    }
  }
  press(kind: Kind, f: Settings = {}, now = Date.now()): string | undefined {
    this.tick(now);
    f = { premium: true, ...f };
    const s = this.state,
      a = s.active,
      m = liveMock(s);
    if (isSelector(kind)) {
      if (a) throw Error("Finish first");
      const p = choose(s, kind, f, now, this.rng);
      if (!p) throw Error(kind === "review" ? "No reviews" : "No matches");
      this.update({
        selected: p.id,
        active: f.start === false ? null : start(p.id, now),
      });
      return this.url(p.id);
    }
    const rating = ratings.find((r) => r.toLowerCase() === kind);
    if (rating) return this.finish(rating, f, now);
    switch (kind) {
      case "topic": {
        if (m) throw Error("Mock active");
        const topic = f.topic?.trim().slice(0, 80) ?? "";
        this.update({ topic: s.topic === topic ? "" : topic });
        break;
      }
      case "mock": {
        if (m) return this.url(a!.problem);
        if (a) throw Error("Finish first");
        const ids = mockSet(s, f, now, this.rng);
        const mock = {
          uid: randomUUID(),
          ids,
          started: now,
          deadline: now + bounded(f.minutes, 60) * 60000,
          ended: null,
        };
        this.update({
          mocks: [...s.mocks, mock],
          active: start(ids[0]!, now, mock.uid),
          selected: ids[0]!,
        });
        return this.url(ids[0]!);
      }
      case "start":
        if (a) return this.url(a.problem);
        if (!s.selected) throw Error("Select first");
        this.update({ active: start(s.selected, now) });
        return this.url(s.selected);
      case "timer":
        if (a) return this.url(a.problem);
        break;
      case "pause":
        if (!a || m) throw Error(m ? "Mock locked" : "No session");
        this.update({
          active: a.since === null ? { ...a, since: now } : pause(a, now),
        });
        break;
      case "hint":
      case "solution":
        if (!a || m) throw Error(m ? "Mock locked" : "No session");
        this.update({ active: { ...a, [kind]: true } });
        if (kind === "solution") return this.url(a.problem, true);
        break;
      case "skip":
        return this.finish("Skipped", f, now);
      case "finish":
        return this.finish(
          ratings.find((r) => r === f.rating) ?? "Good",
          f,
          now,
        );
      case "pomodoro":
        this.update({ pomo: toggle(s.pomo, f, now) });
        break;
      case "reset":
        this.update({ pomo: null });
        break;
    }
  }
  private finish(
    result: Rating | "Skipped",
    f: Settings,
    now: number,
    expired = false,
  ) {
    const s = this.state,
      a = s.active,
      m = liveMock(s);
    if (!a) throw Error("No session");
    // Debounce key bounce when a mock automatically starts its next item.
    if (
      m &&
      !expired &&
      s.attempts.at(-1)?.mock === m.uid &&
      now - a.started < 750
    )
      throw Error("Next problem");
    const attempt: Attempt = {
      ...pause(a, now),
      ended: now,
      elapsed: elapsed(a, now),
      result,
      optimal: f.optimal === "Yes" ? true : f.optimal === "No" ? false : null,
    };
    const attempts = [...s.attempts, attempt];
    let reviews = s.reviews;
    if (result !== "Skipped") {
      const prior = reviews.find((r) => r.problem === a.problem);
      const next = this.scheduler.next(a.problem, result, now, prior);
      reviews = prior
        ? reviews.map((r) => (r === prior ? next : r))
        : [...reviews, next];
    }
    const id = expired ? undefined : m?.ids[m.ids.indexOf(a.problem) + 1];
    const mocks =
      m && !id ? [...s.mocks.slice(0, -1), { ...m, ended: now }] : s.mocks;
    this.update({
      attempts,
      reviews,
      mocks,
      selected: id ?? s.selected,
      active: id ? start(id, now, m!.uid) : null,
    });
    return id ? this.url(id) : undefined;
  }
}
