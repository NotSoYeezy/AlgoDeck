import { bounded, type Pomodoro, type Settings } from "./model.ts";
export const remaining = (p: Pomodoro, now: number) =>
  p.remaining - (p.since === null ? 0 : Math.max(0, now - p.since));
export const duration = (p: Pomodoro) =>
  60000 *
  (p.phase === "Work" ? p.work : p.phase === "Short" ? p.short : p.long);
export function toggle(p: Pomodoro | null, f: Settings, now: number): Pomodoro {
  if (p)
    return {
      ...p,
      remaining: remaining(p, now),
      since: p.since === null ? now : null,
    };
  const work = bounded(f.work, 25);
  return {
    work,
    short: bounded(f.short, 5),
    long: bounded(f.long, 15),
    cycles: bounded(f.cycles, 4, 24),
    cycle: 1,
    phase: "Work",
    remaining: work * 60000,
    since: now,
    notify: !!f.notify,
  };
}
export function advance(p: Pomodoro, now: number): Pomodoro | null {
  while (p.since !== null && remaining(p, now) <= 0) {
    if (p.phase === "Long") return null;
    const work = p.phase === "Work";
    p = {
      ...p,
      since: p.since + p.remaining,
      phase: work ? (p.cycle === p.cycles ? "Long" : "Short") : "Work",
      cycle: p.cycle + Number(!work),
    };
    p.remaining = duration(p);
  }
  return p;
}
