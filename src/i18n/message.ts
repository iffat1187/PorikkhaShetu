import type { Text } from "./en";
import { fill } from "./format";

type Values = Record<string, string | number>;
type Paths<T> = { [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}` }[keyof T & string];
export type NoticeKey = Paths<Text["notices"]>;
export type HistoryKey = keyof Text["history"]["events"];

/** A notice is saved as its name and values, so each reader sees it in their own language. */
export function notice(key: NoticeKey, values: Values): string {
  return JSON.stringify({ key, values });
}

export function readNotice(saved: string, text: Text): string {
  // Notices saved before the app had two languages are plain sentences.
  if (!saved.startsWith("{")) return saved;
  const { key, values } = JSON.parse(saved) as { key: string; values: Values };
  const template = key.split(".").reduce<unknown>((part, name) => (part as Record<string, unknown>)?.[name], text.notices);
  return typeof template === "string" ? fill(template, values) : "";
}
