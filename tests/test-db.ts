import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { seedDemo } from "@/db/seed";

/** 9:00 am in Dhaka on a fixed day, before the demo exam starts. */
export const NOW = new Date("2027-01-15T03:00:00Z");

/** A private in-memory Postgres holding the demo data. */
export async function createTestDb(now = NOW): Promise<Db> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  await seedDemo(db as unknown as Db, now);
  return db as unknown as Db;
}
