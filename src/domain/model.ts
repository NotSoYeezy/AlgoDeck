import { z } from "zod";
export { day } from "./calendar.ts";
export const difficulties = ["Easy", "Medium", "Hard"] as const;
export const ratings = ["Again", "Hard", "Good", "Easy"] as const;
export type Rating = (typeof ratings)[number];
const tag = z.string().trim().min(1).max(80);
const tags = z.array(tag).max(100);
const id = z.int().positive();
const stamp = z.int().nonnegative().max(8640000000000000);
export const problem = z.object({
  id,
  title: z.string().trim().min(1).max(180),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(200),
  difficulty: z.enum(difficulties),
  topics: tags,
  collections: tags,
  companies: tags.default([]),
  premium: z.boolean(),
  neetcodeSlug: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(200)
    .optional(),
});
export const maxProblems = 20000;
export const dataset = z
  .array(problem)
  .min(1)
  .max(maxProblems)
  .refine(
    (rows) => new Set(rows.map((p) => p.id)).size === rows.length,
    "Duplicate IDs",
  );
export type Problem = z.infer<typeof problem>;
const session = z.object({
  uid: z.uuid(),
  problem: id,
  started: stamp,
  since: stamp.nullable(),
  spans: z.array(z.tuple([stamp, stamp])),
  hint: z.boolean(),
  solution: z.boolean(),
  mock: z.uuid().optional(),
});
const attempt = session.extend({
  ended: stamp,
  elapsed: stamp,
  result: z.enum([...ratings, "Skipped"]),
  optimal: z.boolean().nullable(),
});
const review = z.object({
  problem: id,
  last: stamp,
  due: stamp,
  interval: id,
  previous: z.int().nonnegative(),
  count: id,
  successes: z.int().nonnegative(),
  failed: z.boolean(),
});
const mock = z.object({
  uid: z.uuid(),
  started: stamp,
  deadline: stamp,
  ids: z.array(id).min(1).max(20),
  ended: stamp.nullable(),
});
export const preferences = z.object({
  zone: z
    .string()
    .max(80)
    .refine((v) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }, "Invalid timezone"),
  goal: id.max(999),
  interview: z.union([z.literal(""), z.iso.date()]),
});
const pomo = z.object({
  work: id.max(240),
  short: id.max(240),
  long: id.max(240),
  cycles: id.max(24),
  cycle: id,
  phase: z.enum(["Work", "Short", "Long"]),
  remaining: stamp,
  since: stamp.nullable(),
  notify: z.boolean(),
});
export const solvedIds = z
  .array(id)
  .max(maxProblems)
  .refine((ids) => new Set(ids).size === ids.length, "Duplicate solved IDs");
export const stateSchema = z.object({
  version: z.literal(1),
  importedSolved: solvedIds.default([]),
  problems: dataset,
  attempts: z.array(attempt),
  reviews: z.array(review),
  mocks: z.array(mock),
  active: session.nullable(),
  selected: id.nullable(),
  topic: z.string().max(80),
  preferences,
  pomo: pomo.nullable(),
});
export type State = z.infer<typeof stateSchema>;
export type Session = z.infer<typeof session>;
export type Attempt = z.infer<typeof attempt>;
export type Review = z.infer<typeof review>;
export type Mock = z.infer<typeof mock>;
export type Pomodoro = z.infer<typeof pomo>;
export type Settings = {
  label?: string;
  color?: string;
  collection?: string;
  topics?: string;
  difficulty?: string;
  company?: string;
  status?: string;
  recent?: number;
  premium?: boolean;
  start?: boolean;
  topic?: string;
  optimal?: string;
  rating?: Rating;
  days?: number;
  goal?: number;
  date?: string;
  distribution?: string;
  minutes?: number;
  work?: number;
  short?: number;
  long?: number;
  cycles?: number;
  notify?: boolean;
  view?: string;
  shared?: boolean;
};
export function checkBackup(raw: unknown) {
  const s = stateSchema.parse(raw);
  const ids = new Set(s.problems.map((p) => p.id));
  const current = s.mocks.filter((m) => m.ended === null);
  if (
    (s.active && s.active.problem !== s.selected) ||
    (current[0] && current[0] !== s.mocks.at(-1)) ||
    s.mocks.some(
      (m) => new Set(m.ids).size !== m.ids.length || m.started >= m.deadline,
    ) ||
    [
      s.selected,
      ...s.importedSolved,
      s.active?.problem,
      ...s.attempts.map((a) => a.problem),
      ...s.reviews.map((r) => r.problem),
      ...s.mocks.flatMap((m) => m.ids),
    ].some((i) => i != null && !ids.has(i)) ||
    current.length > 1 ||
    current[0]?.uid !== s.active?.mock ||
    s.attempts.some((a) => a.uid === s.active?.uid) ||
    (current[0] &&
      current[0].ids[
        s.attempts.filter((a) => a.mock === current[0]?.uid).length
      ] !== s.active?.problem)
  )
    throw Error("Inconsistent backup");
  return s;
}
export function elapsed(s: Session, now: number) {
  return (
    s.spans.reduce((sum, [a, b]) => sum + b - a, 0) +
    (s.since === null ? 0 : Math.max(0, now - s.since))
  );
}
export function bounded(
  value: number | undefined,
  fallback: number,
  max = 240,
) {
  return value !== undefined &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= max
    ? value
    : fallback;
}
