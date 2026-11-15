import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "./index.js";
import { MIGRATIONS_DIR } from "./migrate.js";
import * as schema from "./schema/index.js";

export interface TestDb {
  db: Db;
  close: () => Promise<void>;
}

/** A fresh in-process Postgres (PGlite) with every migration applied. No Docker needed. */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  return { db, close: () => client.close() };
}
