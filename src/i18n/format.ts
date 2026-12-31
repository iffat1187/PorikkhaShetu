import { banglaDigits } from "@/domain/digits";
import { dhakaDate, dhakaTime } from "@/domain/time";
import type { Interval } from "@/domain/window";
import type { Text } from "./en";

type Dates = Text["dates"];

const BANGLA = /[\u0980-\u09ff]/;

/** Puts values into a sentence: fill("Hello {name}", { name: "Tara" }). Numbers in a Bangla sentence get Bangla digits. */
export function fill(template: string, values: Record<string, string | number>): string {
  const bangla = BANGLA.test(template);
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = values[key] ?? whole;
    return typeof value === "number" && bangla ? banglaDigits(String(value)) : String(value);
  });
}

/** A number on its own, in the digits of the language. */
export function formatNumber(value: number, text: Dates): string {
  return text.digits === "bangla" ? banglaDigits(String(value)) : String(value);
}

/** The full date in Bangladesh, such as "Friday 15 January 2027". */
export function formatDate(moment: Date, text: Dates): string {
  const iso = dhakaDate(moment);
  const [year, month, day] = iso.split("-").map(Number);
  return fill(text.date, {
    weekday: text.weekdays[new Date(`${iso}T00:00:00Z`).getUTCDay()]!,
    day: formatNumber(day!, text),
    month: text.months[month! - 1]!,
    year: formatNumber(year!, text),
  });
}

/** The clock time in Bangladesh, such as "10:00 am". */
export function formatTime(moment: Date, text: Dates): string {
  const [hour, minute] = dhakaTime(moment).split(":");
  const h = Number(hour);
  const clock = `${h % 12 || 12}:${minute}`;
  return fill(text.time, { clock: text.digits === "bangla" ? banglaDigits(clock) : clock, half: h < 12 ? text.am : text.pm });
}

/** A stretch of time, such as "Friday 15 January 2027, 9:30 am to 12:30 pm". */
export function formatWindow({ start, end }: Interval, text: Dates): string {
  const times = { start: formatTime(start, text), end: formatTime(end, text) };
  return dhakaDate(start) === dhakaDate(end)
    ? fill(text.window, { date: formatDate(start, text), ...times })
    : fill(text.windowTwoDays, { startDate: formatDate(start, text), endDate: formatDate(end, text), ...times });
}

/** The day and short month for a calendar picture, such as "15" and "Jan". Always write the full date beside it. */
export function shortDate(moment: Date, text: Dates): { day: string; month: string } {
  const [, month, day] = dhakaDate(moment).split("-").map(Number);
  return { day: formatNumber(day!, text), month: text.shortMonths[month! - 1]! };
}
