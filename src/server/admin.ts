import { and, asc, eq, ne } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Db } from "@/db";
import { type MeetingPoint, centres, checkAnswers, checks, nominations, papers, settings, users } from "@/db/schema";
import { seedDemo } from "@/db/seed";
import type { Role, SessionUser } from "./auth";
import { isId } from "./ids";

export type Person = { id: string; name: string; email: string; role: Role; centre: string | null };
export type Centre = typeof centres.$inferSelect;

export async function listPeople(db: Db, user: SessionUser): Promise<Person[]> {
  if (user.role !== "ADMIN") return [];
  const rows = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, centre: centres.name })
    .from(users)
    .leftJoin(centres, eq(centres.id, users.centreId));
  return rows.sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
}

export async function listFullCentres(db: Db, user: SessionUser): Promise<Centre[]> {
  return user.role === "ADMIN" ? db.select().from(centres).orderBy(asc(centres.name)) : [];
}

const ClassLimit = z.string().trim().regex(/^\d{1,2}$/).transform(Number).pipe(z.number().min(1).max(12));

export async function saveClassLimit(db: Db, user: SessionUser, typed: string): Promise<"OK" | "NOT_FOUND" | "INVALID"> {
  if (user.role !== "ADMIN") return "NOT_FOUND";
  const limit = ClassLimit.safeParse(typed);
  if (!limit.success) return "INVALID";
  const value = String(limit.data);
  await db.insert(settings).values({ key: "sscClassLimit", value }).onConflictDoUpdate({ target: settings.key, set: { value } });
  return "OK";
}

const MAX_POINTS = 20;
const CentreInput = z.object({
  name: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(60),
  office: z.string().trim().max(150),
  /** One meeting point on each line. */
  points: z
    .string()
    .transform((text) => [...new Set(text.split("\n").map((line) => line.trim()).filter(Boolean))])
    .pipe(z.array(z.string().max(80)).min(1).max(MAX_POINTS)),
});
export type CentreField = keyof z.infer<typeof CentreInput>;
export type CentreResult = { ok: true } | { ok: false; error: "NOT_FOUND" } | { ok: false; error: "INVALID"; fields: CentreField[] } | { ok: false; error: "POINT_IN_USE"; point: string };

/** Meeting points that somebody has chosen in a check that is still open. */
async function pointsInUse(tx: Db, centreId: string): Promise<Set<string>> {
  const rows = await tx
    .select({ value: checkAnswers.value })
    .from(checkAnswers)
    .innerJoin(checks, eq(checks.id, checkAnswers.checkId))
    .innerJoin(nominations, eq(nominations.id, checks.nominationId))
    .innerJoin(papers, eq(papers.id, nominations.paperId))
    .where(and(eq(checkAnswers.field, "meetingPoint"), ne(checks.state, "CLOSED"), eq(papers.centreId, centreId)));
  return new Set(rows.map(({ value }) => value));
}

/** Adds a centre, or changes the one with this id. A meeting point keeps its id while its name stays the same. */
export async function saveCentre(db: Db, user: SessionUser, id: string | null, input: unknown): Promise<CentreResult> {
  if (user.role !== "ADMIN" || (id !== null && !isId(id))) return { ok: false, error: "NOT_FOUND" };
  const parsed = CentreInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "INVALID", fields: [...new Set(parsed.error.issues.map((issue) => issue.path[0] as CentreField))] };
  }
  const { name, city, office, points } = parsed.data;

  return db.transaction(async (tx): Promise<CentreResult> => {
    const [before] = id ? await tx.select().from(centres).where(eq(centres.id, id)).for("update") : [];
    if (id && !before) return { ok: false, error: "NOT_FOUND" };
    const old = before?.meetingPoints ?? [];
    const meetingPoints: MeetingPoint[] = points.map((point) => old.find((item) => item.name === point) ?? { id: randomUUID(), name: point });
    if (!id) {
      await tx.insert(centres).values({ name, city, office, meetingPoints });
      return { ok: true };
    }
    const used = await pointsInUse(tx, id);
    const lost = old.find((item) => used.has(item.id) && !meetingPoints.some((point) => point.id === item.id));
    if (lost) return { ok: false, error: "POINT_IN_USE", point: lost.name };
    await tx.update(centres).set({ name, city, office, meetingPoints }).where(eq(centres.id, id));
    return { ok: true };
  });
}

/** Replaces all data with fresh demo data. People stay logged in, because demo accounts keep their ids. */
export async function resetDemo(db: Db, user: SessionUser, now: Date): Promise<boolean> {
  if (user.role !== "ADMIN") return false;
  await seedDemo(db, now);
  return true;
}
