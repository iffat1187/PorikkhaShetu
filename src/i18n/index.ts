import { type Text, en } from "./en";

/** Pages call this instead of importing a language directly. */
export async function getText(): Promise<Text> {
  return en;
}
