import { getText } from "@/i18n";
import type { Text } from "@/i18n/en";
import { Notice } from "./notice";

export type DoneKey = keyof Text["done"];
export type DoneParams = Promise<{ done?: string | string[]; at?: string | string[] }>;

/** Shows the message named in the address. Only known names work, so nobody can put their own words on the page. */
export async function DoneNotice({ params }: { params: DoneParams }) {
  const [{ done: messages }, { done, at }] = await Promise.all([getText(), params]);
  if (typeof done !== "string" || !Object.hasOwn(messages, done)) return null;
  return (
    <Notice key={String(at)} kind={done === "answersDiffer" || done === "roomDiffer" ? "warning" : "success"} announce>
      {messages[done as DoneKey]}
    </Notice>
  );
}
