"use server";

import { notFound, redirect } from "next/navigation";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { recordArrival } from "@/server/coordinator";
import { finish } from "@/server/done";
import { requireRole } from "@/server/session";

export type ArrivalState = { tries: number; time: string; idChecked: boolean; error?: string };

export async function arrivalAction(id: string, previous: ArrivalState, form: FormData): Promise<ArrivalState> {
  const user = await requireRole("COORDINATOR");
  const input = { time: String(form.get("time") ?? ""), idChecked: form.get("idChecked") === "on" };
  const result = await recordArrival(getDb(), user, id, input, new Date());
  if (result.ok) finish("/coordinator", "arrivalSaved");
  if (result.error === "NOT_FOUND") notFound();
  if (result.error === "NOT_ALLOWED") redirect("/coordinator?late=1");
  return { tries: previous.tries + 1, ...input, error: (await getText()).coordinator.badTime };
}
