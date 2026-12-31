/** Applies migrations, then adds demo data if the database is empty. `--reset` always replaces the data. */
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connect, createPool } from "../src/db";
import { requireDataKey } from "../src/db/crypto";
import { users } from "../src/db/schema";
import { seedDemo } from "../src/db/seed";

async function main() {
  // Migrations use Neon's direct connection when it is available.
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) {
    if (process.env.VERCEL) {
      console.warn("DATABASE_URL is not set, so the database was skipped. Logins will not work yet.");
      return;
    }
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }

  requireDataKey(); // Stop before anything is changed.
  const pool = createPool(url, 1);
  try {
    const db = connect(pool);
    await migrate(db, { migrationsFolder: "drizzle" });
    console.log("Migrations applied.");

    const [anyUser] = await db.select({ id: users.id }).from(users).limit(1);
    if (!anyUser || process.argv.includes("--reset")) {
      await seedDemo(db, new Date());
      console.log("Demo data added.");
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
