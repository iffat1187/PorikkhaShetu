import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { DoneKey } from "@/components/done-notice";

/**
 * Ends a server action that worked: goes to `path` and shows the message there.
 * The time in the address makes the same message be read out again. The layout is loaded again
 * too, so the unread count in the header is right.
 */
export function finish(path: string, done: DoneKey): never {
  revalidatePath("/", "layout");
  redirect(`${path}?done=${done}&at=${Date.now()}`);
}
