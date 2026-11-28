import { createDb, type DbHandle } from "./index.js";

export type TestDb = Omit<DbHandle, "migrate">;

/** A fresh in-process Postgres (PGlite) with every migration applied. No Docker needed. */
export async function createTestDb(): Promise<TestDb> {
  const { db, migrate, close } = createDb("pglite://memory");
  await migrate();
  return { db, close };
}
