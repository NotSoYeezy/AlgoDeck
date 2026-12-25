import { glyph } from "./glyphs.ts";
import {
  accents,
  catalog,
  isStatistic,
  type Kind,
} from "../actions/catalog.ts";
import { intervalDays } from "../domain/schedule.ts";
import {
  elapsed,
  ratings,
  type State,
  type Settings,
} from "../domain/model.ts";
import { remaining, duration } from "../domain/pomodoro.ts";
import { liveMock } from "../services/practice.ts";
import { clock, stats, shift, studyTime } from "../services/statistics.ts";
type Face = {
  title: string;
  value: string;
  note?: string;
  progress?: number;
  grid?: number[];
};
const xml = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const ratio = (value: number, total: number) =>
  total ? Math.min(1, value / total) : 0;
export function face(k: Kind, s: State, f: Settings, now: number): Face {
  const a = s.active,
    m = liveMock(s),
    p = s.pomo;
  const selected = s.problems.find((v) => v.id === s.selected);
  const last = s.mocks.at(-1);
  const title = catalog[k][1];
  const timer = a ? clock(elapsed(a, now)) : "--:--";
  const q = (end: number) => clock(Math.ceil((end - now) / 1000) * 1000);
  const rating = ratings.find((r) => r.toLowerCase() === k);
  if (rating) {
    const previous = a
      ? s.reviews.find((r) => r.problem === a.problem)?.interval
      : 0;
    return { title, value: intervalDays(rating, previous) + "d" };
  }
  if (isStatistic(k)) {
    const v = stats(
      s,
      k === "topicprogress" ? { ...f, topics: f.topic || s.topic } : f,
      now,
    );
    switch (k) {
      case "progress":
      case "topicprogress":
        return {
          title:
            k === "topicprogress"
              ? m
                ? "Topic"
                : f.topic || s.topic || title
              : title,
          value: v.done + "/" + v.total,
          progress: ratio(v.done, v.total),
        };
      case "goal":
        return {
          title,
          value: v.daily + "/" + v.goal,
          progress: ratio(v.daily, v.goal),
        };
      case "streak":
        return { title, value: v.streak + "d" };
      case "average":
        return { title, value: clock(v.average) };
      case "success":
        return { title, value: v.rate + "%", progress: v.rate / 100 };
      case "queue":
        return { title, value: String(v.due) };
      case "countdown":
        return {
          title,
          value:
            v.days === null ? "Set date" : v.days < 0 ? "Past" : v.days + "d",
        };
      case "study":
        return { title, value: studyTime(v.todayMs) };
      case "heatmap":
        return {
          title,
          value: "",
          grid: Array.from(
            { length: 35 },
            (_, i) => v.counts[shift(v.today, i - 34)] || 0,
          ),
        };
    }
  }
  switch (k) {
    case "track":
      return a
        ? {
            title: "LC " + a.problem,
            value: timer,
            note: m ? "Mock" : a.since === null ? "Paused" : "Tracking",
          }
        : { title, value: "TAB" };
    case "topic":
      return {
        title: m ? "Mock" : f.topic || "All topics",
        value: m ? "Locked" : (f.topic || "") === s.topic ? "ON" : "OFF",
      };
    case "timer":
      return {
        title: a ? "LC " + a.problem : title,
        value: timer,
        note: a ? (a.since === null ? "Paused" : selected?.difficulty) : "Idle",
      };
    case "start":
      return {
        title: a ? "Reopen" : title,
        value: selected ? "#" + selected.id : "GO",
      };
    case "pause":
      return { title: a?.since === null ? "Resume" : title, value: timer };
    case "mock": {
      if (m)
        return {
          title: "Mock " + (m.ids.indexOf(a!.problem) + 1) + "/" + m.ids.length,
          value: q(m.deadline),
          progress: ratio(m.deadline - now, m.deadline - m.started),
        };
      if (last) {
        const count = s.attempts.filter(
          (v) =>
            v.mock === last.uid &&
            v.result !== "Skipped" &&
            v.result !== "Again",
        ).length;
        return {
          title: "Last mock",
          value: count + "/" + last.ids.length,
          note: "Tap to start",
        };
      }
      return { title, value: (f.minutes || 60) + ":00" };
    }
    case "pomodoro":
      return p
        ? {
            title: p.since === null ? "Paused" : p.phase,
            value: clock(Math.ceil(remaining(p, now) / 1000) * 1000),
            note: p.cycle + "/" + p.cycles,
            progress: ratio(remaining(p, now), duration(p)),
          }
        : { title, value: (f.work || 25) + ":00" };
    case "solution":
    case "hint":
      return { title, value: m ? "Locked" : a?.[k] ? "Used" : catalog[k][2] };
    case "finish":
      return { title, value: f.rating || "Good" };
    case "random":
    case "next":
    case "company":
    case "weakest":
    case "review":
      return {
        title,
        value: catalog[k][2],
        note: m
          ? "Mock"
          : f.company ||
            (f.shared !== false && s.topic) ||
            f.difficulty ||
            f.collection,
      };
  }
  return { title, value: catalog[k][2] };
}
export function bar(s: State, f: Settings, now: number) {
  const kind =
    (
      {
        Session: "timer",
        "Daily goal": "goal",
        Interview: "countdown",
        Pomodoro: "pomodoro",
        Streak: "streak",
        "Review queue": "queue",
        Mock: "mock",
      } as Record<string, Kind>
    )[f.view || "Session"] ?? "timer";
  const v = face(kind, s, f, now);
  return { caption: (f.label || v.title).slice(0, 12), metric: v.value };
}
export function svg(k: Kind, v: Face, f: Settings = {}) {
  const color =
    f.color && /^#[0-9a-f]{6}$/i.test(f.color)
      ? f.color
      : accents[k] || "#5ce1ad";
  function line(text: string, y: number, size: number, fill: string) {
    const short = Array.from(text).slice(0, 12).join("");
    return (
      '<text x="72" y="' +
      y +
      '" font-size="' +
      Math.min(size, Math.floor(196 / Math.max(1, short.length))) +
      '" fill="' +
      fill +
      '">' +
      xml(short) +
      "</text>"
    );
  }
  const rings =
    v.progress === undefined
      ? ""
      : `<circle cx="72" cy="72" r="67" stroke="#293940" fill="none" stroke-width="6"/><circle cx="72" cy="72" r="67" fill="none" stroke="${color}" stroke-width="6" stroke-dasharray="${Math.max(0, v.progress) * 421} 422" transform="rotate(-90 72 72)"/>`;
  const picture =
    [
      "random",
      "next",
      "review",
      "weakest",
      "company",
      "dashboard",
      "hint",
      "solution",
      "skip",
      "reset",
      "track",
      "start",
    ].includes(k) && v.value === catalog[k][2];
  const body = picture
    ? `<g transform="translate(48 ${v.note ? 51 : 59}) scale(2)">${glyph(k)}</g>`
    : v.grid
      ? v.grid
          .map(
            (n, i) =>
              `<rect x="${17 + Math.floor(i / 5) * 16}" y="${43 + (i % 5) * 16}" width="13" height="13" rx="3" fill="${color}" opacity="${n ? Math.min(1, 0.35 + n * 0.18) : 0.12}"/>`,
          )
          .join("")
      : line(v.value, v.note ? 87 : 96, 43, "#f8fafc");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" fill="#0b1319"/>${rings}<g text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold">${line(f.label || v.title, v.grid ? 31 : 44, 23, color)}${body}${line(v.note || "", 119, 18, "#b2c5cf")}</g></svg>`;
}
