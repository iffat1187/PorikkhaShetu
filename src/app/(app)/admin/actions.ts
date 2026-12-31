"use server";

import { notFound } from "next/navigation";
import type { FormError } from "@/components/form";
import { getDb } from "@/db";
import { getText } from "@/i18n";
import { fill } from "@/i18n/format";
import { type CentreField, resetDemo, saveCentre, saveClassLimit } from "@/server/admin";
import { finish } from "@/server/done";
import { requireRole } from "@/server/session";

export async function resetAction(): Promise<void> {
  const user = await requireRole("ADMIN");
  if (!(await resetDemo(getDb(), user, new Date()))) notFound();
  finish("/admin", "demoReset");
}

export type LimitState = { tries: number; value: string; error?: string };

export async function limitAction(previous: LimitState, form: FormData): Promise<LimitState> {
  const user = await requireRole("ADMIN");
  const value = String(form.get("limit") ?? "").slice(0, 10);
  const result = await saveClassLimit(getDb(), user, value);
  if (result === "OK") finish("/admin", "settingSaved");
  if (result === "NOT_FOUND") notFound();
  return { tries: previous.tries + 1, value, error: (await getText()).admin.errors.limit };
}

export type CentreState = {
  tries: number;
  values: Record<CentreField, string>;
  errors: (FormError & { field: CentreField })[];
};

export async function centreAction(id: string | null, previous: CentreState, form: FormData): Promise<CentreState> {
  const user = await requireRole("ADMIN");
  const typed = (name: CentreField) => String(form.get(name) ?? "").slice(0, 3000);
  const values = { name: typed("name"), city: typed("city"), office: typed("office"), points: typed("points") };
  const result = await saveCentre(getDb(), user, id, values);
  if (result.ok) finish("/admin", "centreSaved");
  if (result.error === "NOT_FOUND") notFound();
  const words = (await getText()).admin.errors;
  const errors =
    result.error === "INVALID"
      ? result.fields.map((field) => ({ field, message: words[field] }))
      : [{ field: "points" as const, message: fill(words.pointInUse, { point: result.point }) }];
  return { tries: previous.tries + 1, values, errors };
}
