import { day, type State, type Problem, type Settings } from "./model.ts";
import type { selectors } from "../actions/catalog.ts";
export const norm = (s: string) => s.toLowerCase().trim();
export const list = (text = "") => text.split(",").map(norm).filter(Boolean);
export function matches(p: Problem, f: Settings) {
  const topics = list(f.topics),
    levels = list(f.difficulty),
    companies = list(f.company);
  return (
    (!levels.length || levels.includes(norm(p.difficulty))) &&
    (!topics.length || p.topics.some((t) => topics.includes(norm(t)))) &&
    (!companies.length ||
      p.companies.some((c) => companies.includes(norm(c)))) &&
    (!f.collection ||
      p.collections.some((c) => norm(c) === norm(f.collection!))) &&
    (!f.premium || !p.premium)
  );
}
export const solved = (s: State) =>
  new Set([
    ...s.importedSolved,
    ...s.attempts
      .filter((a) => a.result !== "Skipped" && a.result !== "Again")
      .map((a) => a.problem),
  ]);
export function pool(s: State, f: Settings, now: number) {
  const done = solved(s);
  const recent = new Set(
    s.attempts
      .filter((a) => a.ended > now - (f.recent || 0) * day)
      .map((a) => a.problem),
  );
  return s.problems.filter(
    (p) =>
      matches(p, f) &&
      (!s.topic ||
        f.shared === false ||
        p.topics.some((t) => norm(t) === norm(s.topic))) &&
      !recent.has(p.id) &&
      (f.status === "Solved"
        ? done.has(p.id)
        : f.status === "Unsolved"
          ? !done.has(p.id)
          : true),
  );
}
export function proficiency(s: State) {
  const table = new Map<string, { total: number; passed: number }>();
  const byId = new Map(s.problems.map((p) => [p.id, p]));
  for (const a of s.attempts) {
    if (a.result === "Skipped") continue;
    for (const t of byId.get(a.problem)!.topics) {
      const entry = table.get(t) ?? { total: 0, passed: 0 };
      entry.total++;
      if (a.result !== "Again") entry.passed++;
      table.set(t, entry);
    }
  }
  return [...table]
    .map(([topic, v]) => ({ topic, rate: v.passed / v.total, ...v }))
    .sort((a, b) => a.rate - b.rate || b.total - a.total);
}
export function choose(
  s: State,
  mode: (typeof selectors)[number],
  f: Settings,
  now: number,
  rng: () => number,
) {
  if (mode === "company" && !list(f.company).length) throw Error("Set company");
  let options = pool(s, f, now);
  if (mode === "next")
    return options.find((p) => p.id > (s.selected ?? 0)) ?? options[0];
  if (mode === "review") {
    const byId = new Map(options.map((p) => [p.id, p]));
    const rank = (r: State["reviews"][number]) =>
      (r.due <= now ? 2 : 0) + Number(r.failed);
    const first = s.reviews
      .filter((r) => byId.has(r.problem) && (r.due <= now || r.failed))
      .sort((a, b) => rank(b) - rank(a) || a.due - b.due)[0];
    return first && byId.get(first.problem);
  }
  if (mode === "weakest") {
    const weakest = proficiency(s).find((t) =>
      options.some((p) => p.topics.includes(t.topic)),
    );
    if (weakest)
      options = options.filter((p) => p.topics.includes(weakest.topic));
  }
  return options[Math.floor(rng() * options.length)];
}
export function mockSet(s: State, f: Settings, now: number, rng: () => number) {
  const levels = list(f.distribution || "Medium,Medium");
  if (!levels.length || levels.length > 20) throw Error("Check count");
  const options = pool(s, { ...f, shared: false, difficulty: "" }, now);
  return levels.map((level) => {
    const group = options.filter((p) => norm(p.difficulty) === level);
    const p = group[Math.floor(rng() * group.length)];
    if (!p) throw Error("Pool too small");
    options.splice(options.indexOf(p), 1);
    return p.id;
  });
}
