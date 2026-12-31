"use server";

import { notFound, redirect } from "next/navigation";
import type { FormError } from "@/components/form";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { finish } from "@/server/done";
import { type BusyField, addBusyBlock, removeBusyBlock, replyToInvitation, reportAbsence } from "@/server/scribe";
import { requireRole } from "@/server/session";

const typed = (form: FormData, name: string) => String(form.get(name) ?? "").slice(0, 300);

async function reply(form: FormData, answer: "ACCEPTED" | "DECLINED"): Promise<void> {
  const user = await requireRole("SCRIBE");
  const result = await replyToInvitation(getDb(), user, typed(form, "nominationId"), answer);
  if (result.ok) finish("/scribe", answer === "ACCEPTED" ? "accepted" : "declined");
  if (result.error === "NOT_FOUND") notFound();
  redirect("/scribe?late=1");
}

export async function acceptAction(form: FormData): Promise<void> {
  await reply(form, "ACCEPTED");
}

export async function declineAction(form: FormData): Promise<void> {
  await reply(form, "DECLINED");
}

export async function absenceAction(form: FormData): Promise<void> {
  const user = await requireRole("SCRIBE");
  const result = await reportAbsence(getDb(), user, typed(form, "nominationId"));
  if (result.ok) finish("/scribe", "absenceReported");
  if (result.error === "NOT_FOUND") notFound();
  redirect("/scribe?late=1");
}

export type BusyFormState = {
  tries: number;
  values: Record<BusyField, string>;
  errors: FormError[];
  fields: Partial<Record<BusyField, string>>;
};

const FIELDS: BusyField[] = ["label", "date", "start", "end"];

export async function addBusyAction(previous: BusyFormState, form: FormData): Promise<BusyFormState> {
  const user = await requireRole("SCRIBE");
  const values = Object.fromEntries(FIELDS.map((field) => [field, typed(form, field)])) as BusyFormState["values"];
  const result = await addBusyBlock(getDb(), user, values);
  if (result.ok) finish("/scribe", "busyAdded");
  if (result.error === "NOT_FOUND") notFound();

  const { errors: words } = (await getText()).scribe;
  if (result.error === "TOO_MANY") return { tries: previous.tries + 1, values, errors: [{ message: words.tooMany }], fields: {} };
  const fields: BusyFormState["fields"] = {};
  for (const field of FIELDS) {
    const problem = result.fields[field];
    if (problem) fields[field] = problem === "END_BEFORE_START" ? words.endBeforeStart : words[field];
  }
  const errors = FIELDS.flatMap((field) => (fields[field] ? [{ field, message: fields[field] }] : []));
  return { tries: previous.tries + 1, values, errors, fields };
}

export async function removeBusyAction(form: FormData): Promise<void> {
  const user = await requireRole("SCRIBE");
  // Already gone, for example after a second click, is fine too: the time is no longer there.
  await removeBusyBlock(getDb(), user, typed(form, "busyId"));
  finish("/scribe", "busyRemoved");
}
