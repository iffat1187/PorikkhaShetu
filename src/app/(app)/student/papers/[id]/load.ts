import { notFound } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { getPaper } from "@/server/papers";
import { requireRole } from "@/server/session";

/** The student and their own paper, read once per request for the title and the page. Otherwise "not found". */
export const loadOwnPaper = cache(async (id: string) => {
  const user = await requireRole("STUDENT");
  const paper = await getPaper(getDb(), user, id);
  if (!paper) notFound();
  return { user, paper };
});
