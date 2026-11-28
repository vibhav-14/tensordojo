// Drops every table, type and migration record in DATABASE_URL. Development only, and
// only for a database on this machine: `pnpm db:reset` follows this with db:migrate and
// db:seed.
import { sql } from "drizzle-orm";
import { createDb } from "../src/db/index.js";
import { getDatabaseUrl, isLocalUrl } from "../src/env.js";

if (process.env.NODE_ENV === "production") {
  console.error("db:reset refuses to run with NODE_ENV=production");
  process.exit(1);
}
const url = getDatabaseUrl();
if (!isLocalUrl(url)) {
  console.error(
    "db:reset refuses a DATABASE_URL that is not localhost, 127.0.0.1, ::1 or pglite://",
  );
  process.exit(1);
}

const { db, close } = createDb(url);
try {
  await db.execute(sql`drop schema if exists drizzle cascade`);
  await db.execute(sql`drop schema if exists public cascade`);
  await db.execute(sql`create schema public`);
  console.log("database emptied");
} finally {
  await close();
}
