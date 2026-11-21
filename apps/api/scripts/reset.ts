// Drops every table, type and migration record in DATABASE_URL. Development only:
// `pnpm db:reset` follows this with db:migrate and db:seed.
import { sql } from "drizzle-orm";
import { createDb } from "../src/db/index.js";
import { getEnv } from "../src/env.js";

const env = getEnv();
if (env.NODE_ENV === "production") {
  console.error("db:reset refuses to run with NODE_ENV=production");
  process.exit(1);
}

const { db, close } = createDb(env.DATABASE_URL);
try {
  await db.execute(sql`drop schema if exists drizzle cascade`);
  await db.execute(sql`drop schema if exists public cascade`);
  await db.execute(sql`create schema public`);
  console.log("database emptied");
} finally {
  await close();
}
