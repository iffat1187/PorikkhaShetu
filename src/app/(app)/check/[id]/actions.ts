"use server";

import { notFound, redirect } from "next/navigation";
import type { FormError } from "@/components/form";
import { getDb } from "@/db";
import { type Answers, CHECK_FIELDS, type CheckField } from "@/domain/check";
import { getText } from "@/i18n";
import { finish } from "@/server/done";
import { checkPath, confirmCheck, sendAnswers } from "@/server/plan-check";
import { requireUser } from "@/server/session";

export type AnswerFormState = {
  tries: number;
  values: Partial<Answers>;
  errors: FormError[];
  fields: Partial<Record<CheckField, string>>;
};

export async function answerAction(id: string, previous: AnswerFormState, form: FormData): Promise<AnswerFormState> {
  const user = await requireUser();
  const values = Object.fromEntries(CHECK_FIELDS.map((field) => [field, String(form.get(field) ?? "").slice(0, 300)])) as Answers;
  const result = await sendAnswers(getDb(), user, id, values, new Date());
  if (result.ok) {
    finish(checkPath(id), ({ WAITING: "answersWaiting", MISMATCH: "answersDiffer", MATCHED: "answersMatch" } as const)[result.outcome]);
  }
  if (result.error === "NOT_FOUND") notFound();
  if (result.error !== "INVALID") redirect(`${checkPath(id)}?late=1`);

  const words = (await getText()).check.errors;
  return {
    tries: previous.tries + 1,
    values,
    errors: result.fields.map((field) => ({ field, message: words[field] })),
    fields: Object.fromEntries(result.fields.map((field) => [field, words[field]])),
  };
}

export async function confirmAction(form: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(form.get("checkId") ?? "");
  const result = await confirmCheck(getDb(), user, id, new Date());
  if (result.ok) finish(checkPath(id), result.both ? "confirmedBoth" : "confirmedOne");
  if (result.error === "NOT_FOUND") notFound();
  redirect(`${checkPath(id)}?late=1`);
}
