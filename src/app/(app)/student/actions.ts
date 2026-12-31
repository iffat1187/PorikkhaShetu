"use server";

import { notFound, redirect } from "next/navigation";
import type { FormError } from "@/components/form";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { finish } from "@/server/done";
import { type Kind, activateStandby, nominate } from "@/server/nominations";
import { type PaperField, type SaveResult, createPaper, deletePaper, reportStudentArrival, studentPaperPath, updatePaper } from "@/server/papers";
import { requireRole } from "@/server/session";

export type PaperFormState = {
  /** Goes up with each failed try, so the form is drawn again with what was typed. */
  tries: number;
  values: Record<PaperField, string>;
  errors: FormError[];
  fields: Partial<Record<PaperField, string>>;
};

const FIELDS: PaperField[] = ["subject", "date", "start", "end", "centreId", "room", "extraMinutes"];

const typed = (form: FormData, name: string) => String(form.get(name) ?? "").slice(0, 300);

function readForm(form: FormData): Record<PaperField, string> {
  return Object.fromEntries(FIELDS.map((field) => [field, typed(form, field)])) as Record<PaperField, string>;
}

async function showErrors(
  previous: PaperFormState,
  values: PaperFormState["values"],
  result: Extract<SaveResult, { ok: false }>,
): Promise<PaperFormState> {
  if (result.error === "NOT_FOUND") notFound();
  const { errors: words } = (await getText()).papers;
  if (result.error === "TOO_MANY") return { tries: previous.tries + 1, values, errors: [{ message: words.tooMany }], fields: {} };
  const fields: PaperFormState["fields"] = {};
  for (const field of FIELDS) {
    const problem = result.fields[field];
    if (problem) fields[field] = problem === "END_BEFORE_START" ? words.endBeforeStart : words[field];
  }
  const errors = FIELDS.flatMap((field) => (fields[field] ? [{ field, message: fields[field] }] : []));
  return { tries: previous.tries + 1, values, errors, fields };
}

export async function createPaperAction(previous: PaperFormState, form: FormData): Promise<PaperFormState> {
  const user = await requireRole("STUDENT");
  const values = readForm(form);
  const result = await createPaper(getDb(), user, values);
  if (!result.ok) return showErrors(previous, values, result);
  finish(studentPaperPath(result.id), "paperAdded");
}

export async function updatePaperAction(id: string, previous: PaperFormState, form: FormData): Promise<PaperFormState> {
  const user = await requireRole("STUDENT");
  const values = readForm(form);
  const result = await updatePaper(getDb(), user, id, values);
  if (!result.ok) return showErrors(previous, values, result);
  finish(studentPaperPath(result.id), result.restarted > 0 ? "paperRestarted" : "paperSaved");
}

export async function deletePaperAction(form: FormData): Promise<void> {
  const user = await requireRole("STUDENT");
  if (!(await deletePaper(getDb(), user, typed(form, "paperId")))) notFound();
  finish("/student", "paperDeleted");
}

export type NominateFormState = { tries: number; values: Partial<Record<Kind, string>>; errors: FormError[]; fields: Partial<Record<Kind, string>> };

export async function nominateAction(paperId: string, previous: NominateFormState, form: FormData): Promise<NominateFormState> {
  const user = await requireRole("STUDENT");
  const values = { MAIN: typed(form, "MAIN"), STANDBY: typed(form, "STANDBY") };
  const result = await nominate(getDb(), user, paperId, values);
  if (result.ok) finish(studentPaperPath(paperId), "nominated");
  if (result.error === "NOT_FOUND") notFound();
  const message = (await getText()).nominations.errors[result.error];
  const kind = "kind" in result ? result.kind : undefined;
  return {
    tries: previous.tries + 1,
    values,
    errors: [{ message, field: kind }],
    fields: kind ? { [kind]: message } : {},
  };
}

export async function takeOverAction(form: FormData): Promise<void> {
  const user = await requireRole("STUDENT");
  const paperId = typed(form, "paperId");
  const result = await activateStandby(getDb(), user, paperId, new Date());
  if (result === "NOT_FOUND") notFound();
  if (result === "OK") finish(studentPaperPath(paperId), "tookOver");
  redirect(`${studentPaperPath(paperId)}?late=1`);
}

export type ArriveState = { tries: number; contact: string; error?: string };

export async function arriveAction(paperId: string, previous: ArriveState, form: FormData): Promise<ArriveState> {
  const user = await requireRole("STUDENT");
  const contact = typed(form, "contact");
  const result = await reportStudentArrival(getDb(), user, paperId, contact, new Date());
  if (result === "OK") finish(studentPaperPath(paperId), "arrivedSaved");
  if (result !== "NO_CONTACT") notFound();
  return { tries: previous.tries + 1, contact, error: (await getText()).paperTools.noContact };
}
