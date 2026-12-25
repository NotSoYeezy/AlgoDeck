import { day, type Rating, type Review } from "./model.ts";
export interface ReviewScheduler {
  next(problem: number, result: Rating, now: number, prior?: Review): Review;
}
export function intervalDays(result: Rating, previous = 0) {
  const base = { Again: 1, Hard: 3, Good: 7, Easy: 14 }[result];
  return result === "Again"
    ? 1
    : Math.min(
        36500,
        Math.max(
          base,
          Math.ceil(previous * { Hard: 1.3, Good: 2, Easy: 2.5 }[result]),
        ),
      );
}
export class IntervalScheduler implements ReviewScheduler {
  next(problem: number, result: Rating, now: number, prior?: Review): Review {
    const previous = prior?.interval ?? 0;
    const failed = result === "Again";
    const interval = intervalDays(result, previous);
    return {
      problem,
      last: now,
      due: now + interval * day,
      interval,
      previous,
      count: (prior?.count ?? 0) + 1,
      successes: failed ? 0 : (prior?.successes ?? 0) + 1,
      failed,
    };
  }
}
