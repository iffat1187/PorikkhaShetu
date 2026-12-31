"use server";

import { notFound, redirect } from "next/navigation";
import type { FormError } from "@/components/form";
import { getDb } from "@/db";
import { ROOM_FIELDS, type RoomAnswers } from "@/domain/room-check";
import { getText } from "@/i18n";
import { finish } from "@/server/done";
import { sendRoomAnswers } from "@/server/room-check";
import { requireUser } from "@/server/session";

export type RoomState = { tries: number; values: Partial<RoomAnswers>; errors: FormError[] };

export async function roomAction(paperId: string, previous: RoomState, form: FormData): Promise<RoomState> {
  const user = await requireUser();
  const values = Object.fromEntries(ROOM_FIELDS.map((field) => [field, String(form.get(field) ?? "").slice(0, 100)])) as RoomAnswers;
  const result = await sendRoomAnswers(getDb(), user, paperId, values, new Date());
  if (result.ok) finish(`/room/${paperId}`, ({ WAITING: "roomWaiting", DIFFER: "roomDiffer", AGREED: "roomAgreed" } as const)[result.outcome]);
  if (result.error === "NOT_FOUND") notFound();
  if (result.error === "NOT_OPEN") redirect(`/room/${paperId}?late=1`);
  const words = (await getText()).room.errors;
  return { tries: previous.tries + 1, values, errors: result.fields.map((field) => ({ field, message: words[field] })) };
}
