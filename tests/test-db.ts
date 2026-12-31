import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { seedDemo } from "@/db/seed";

/** 9:00 am in Dhaka on a fixed day, before the demo exam starts. */
export const NOW = new Date("2027-01-15T03:00:00Z");

const templates = new Map<number, Promise<PGlite>>();

/** Set up once for each start time, then copied, because hashing the demo passwords is slow. */
function seededTemplate(now: Date): Promise<PGlite> {
  const key = now.getTime();
  const ready = templates.get(key) ?? (async () => {
    const client = await PGlite.create();
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: "drizzle" });
    await seedDemo(db as unknown as Db, now);
    return client;
  })();
  templates.set(key, ready);
  return ready;
}

let previous: PGlite | undefined;

/** A private in-memory Postgres holding the demo data. Closes the one before it, which would otherwise fill the memory. */
export async function createTestDb(now = NOW): Promise<Db> {
  await previous?.close();
  const copy = (await (await seededTemplate(now)).clone()) as PGlite;
  previous = copy;
  return drizzle(copy, { schema }) as unknown as Db;
}
