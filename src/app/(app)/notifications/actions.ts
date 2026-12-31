"use server";

import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { finish } from "@/server/done";
import { markAllRead, markRead } from "@/server/notify";
import { requireUser } from "@/server/session";

export async function markReadAction(form: FormData): Promise<void> {
  const user = await requireUser();
  if (!(await markRead(getDb(), user, String(form.get("noticeId") ?? ""), new Date()))) notFound();
  finish("/notifications", "read");
}

export async function markAllReadAction(): Promise<void> {
  const user = await requireUser();
  await markAllRead(getDb(), user, new Date());
  finish("/notifications", "allRead");
}
