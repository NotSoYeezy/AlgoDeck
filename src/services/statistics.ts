import {
  day,
  type State,
  type Settings,
  type Attempt,
} from "../domain/model.ts";
import { matches, proficiency, solved } from "../domain/select.ts";
import { dateKey, shift, countdown } from "../domain/calendar.ts";
export {
  dateKey,
  shift,
  clock,
  countdown,
  studyTime,
} from "../domain/calendar.ts";
const passed = (a: Attempt) => a.result !== "Skipped" && a.result !== "Again";
// Find the local midnight boundary even on 23/25-hour days.
function studyByDay(spans: number[][], zone: string, first: string) {
  const totals: Record<string, number> = {};
  for (const [from, to] of spans) {
    if (
      from === undefined ||
      to === undefined ||
      to <= from ||
      dateKey(to, zone) < first
    )
      continue;
    let t = Math.max(from, Date.parse(first) - day);
    while (t < to) {
      const key = dateKey(t, zone);
      let end = to;
      if (dateKey(to - 1, zone) !== key) {
        let lo = t;
        while (end - lo > 1) {
          const mid = lo + Math.floor((end - lo) / 2);
          if (dateKey(mid, zone) === key) lo = mid;
          else end = mid;
        }
      }
      totals[key] = (totals[key] ?? 0) + end - t;
      t = end;
    }
  }
  return totals;
}
export function stats(s: State, f: Settings, now: number) {
  const { zone } = s.preferences,
    today = dateKey(now, zone);
  const first =
    f.days && f.days > 0
      ? shift(today, 1 - Math.min(36500, Math.floor(f.days)))
      : "0000-01-01";
  const problems = s.problems.filter((p) => matches(p, f));
  const ids = new Set(problems.map((p) => p.id));
  const all = s.attempts.filter(
    (a) => ids.has(a.problem) && dateKey(a.ended, zone) >= first,
  );
  const rated = all.filter((a) => a.result !== "Skipped");
  const successes = rated.filter(passed);
  const done = new Set(successes.map((a) => a.problem));
  // An imported checkmark has no reliable solve date.
  if (!f.days) for (const id of s.importedSolved) if (ids.has(id)) done.add(id);
  const counts: Record<string, number> = {};
  const daily = new Set<number>();
  for (const a of rated) {
    const d = dateKey(a.ended, zone);
    counts[d] = (counts[d] ?? 0) + 1;
    if (d === today && passed(a)) daily.add(a.problem);
  }
  let streak = 0,
    d = counts[today] ? today : shift(today, -1);
  while (counts[d]) {
    streak++;
    d = shift(d, -1);
  }
  const spans = all.flatMap((a) => a.spans);
  if (s.active && ids.has(s.active.problem)) {
    spans.push(...s.active.spans);
    if (s.active.since !== null) spans.push([s.active.since, now]);
  }
  const time = studyByDay(
    spans.map(([a, b]) => [a, Math.min(b, now)]),
    zone,
    shift(today, -6),
  );
  const due = s.reviews.filter(
    (r) => ids.has(r.problem) && r.due <= now,
  ).length;
  const goal = f.goal || s.preferences.goal;
  const average = successes.length
    ? successes.reduce((sum, a) => sum + a.elapsed, 0) / successes.length
    : 0;
  return {
    today,
    counts,
    streak,
    daily: daily.size,
    goal,
    done: done.size,
    total: ids.size,
    average,
    rate: rated.length
      ? Math.round((successes.length * 100) / rated.length)
      : 0,
    due,
    days: countdown(f.date || s.preferences.interview, today),
    todayMs: time[today] || 0,
    weekMs: Array.from(
      { length: 7 },
      (_, i) => time[shift(today, -i)] || 0,
    ).reduce((a, b) => a + b, 0),
  };
}
export function dashboardData(s: State, now: number) {
  const summary = stats(s, {}, now);
  const done = solved(s);
  const difficulties = ["Easy", "Medium", "Hard"].map((level) => {
    const group = s.problems.filter((p) => p.difficulty === level);
    return {
      level,
      total: group.length,
      count: group.filter((p) => done.has(p.id)).length,
    };
  });
  const trend = Array.from({ length: 8 }, (_, i) => {
    const start = shift(summary.today, -55 + i * 7);
    const group = s.attempts.filter((a) => {
      const key = dateKey(a.ended, s.preferences.zone);
      return passed(a) && key >= start && key < shift(start, 7);
    });
    return {
      start,
      average: group.length
        ? group.reduce((n, a) => n + a.elapsed, 0) / group.length
        : null,
    };
  });
  return {
    summary,
    difficulties,
    trend,
    topics: proficiency(s),
    state: s,
    now,
  };
}
