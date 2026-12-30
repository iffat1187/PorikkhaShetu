/** All exam times are Bangladesh time, which is UTC+6 all year. */
const OFFSET_MS = 6 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** Turns "2026-12-31" and "10:00" in Dhaka into an exact moment. */
export function fromDhaka(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+06:00`);
}

/** The Dhaka calendar date, as YYYY-MM-DD. */
export function dhakaDate(moment: Date): string {
  return new Date(moment.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** The Dhaka clock time, as 24-hour HH:mm. */
export function dhakaTime(moment: Date): string {
  return new Date(moment.getTime() + OFFSET_MS).toISOString().slice(11, 16);
}

/** Moves a YYYY-MM-DD date by a number of days. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}
