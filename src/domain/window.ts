import { MINUTE_MS } from "./time";

export const DEFAULT_REPORTING_MINUTES = 30;

export type Interval = { start: Date; end: Date };
export type PaperTimes = { startsAt: Date; endsAt: Date; extraMinutes: number };

/** From reporting time until the end of the student's extra time. */
export function attendanceWindow(paper: PaperTimes, reportingMinutes = DEFAULT_REPORTING_MINUTES): Interval {
  return {
    start: new Date(paper.startsAt.getTime() - reportingMinutes * MINUTE_MS),
    end: new Date(paper.endsAt.getTime() + paper.extraMinutes * MINUTE_MS),
  };
}

/** The end is not included, so back-to-back commitments do not overlap. */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Returns every commitment that clashes with the attendance window. */
export function findClashes<T extends Interval>(window: Interval, commitments: T[]): T[] {
  return commitments.filter((commitment) => overlaps(window, commitment));
}

/** 15 minutes for each hour, at least 10, rounded up to a whole minute. */
export function defaultExtraMinutes(startsAt: Date, endsAt: Date): number {
  const examMinutes = (endsAt.getTime() - startsAt.getTime()) / MINUTE_MS;
  return Math.max(10, Math.ceil(examMinutes / 4));
}
