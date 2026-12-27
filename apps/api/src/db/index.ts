import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import * as schema from "./schema/index.js";

export { schema };
export * from "./schema/index.js";

/** A Drizzle database over the app schema, whether backed by node-postgres or PGlite. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface DbHandle {
  db: Db;
  /** Applies pending migrations with Drizzle's runtime migrator (no drizzle-kit needed). */
  migrate: () => Promise<void>;
  /** Ends the pool or closes the embedded database. */
  close: () => Promise<void>;
}

/** The committed drizzle-kit migrations; the same relative path from `src/db` and `dist/db`. */
export const MIGRATIONS_DIR = fileURLToPath(new URL("../../drizzle", import.meta.url));

const PGLITE_SCHEME = "pglite://";
const CONNECT_TIMEOUT_MS = 10_000;
const PGLITE_IN_MEMORY = "memory";

/**
 * Opens the database at `url`. A postgres:// URL uses a node-postgres pool. For local
 * development without a server, `pglite://<dir>` opens an embedded PGlite database stored
 * in <dir> (relative to the working directory) and `pglite://memory` an in-memory one;
 * env.ts refuses pglite:// in production.
 */
export function createDb(url: string, { poolMax }: { poolMax?: number } = {}): DbHandle {
  const migrationsFolder = MIGRATIONS_DIR;
  if (url.startsWith(PGLITE_SCHEME)) {
    const location = url.slice(PGLITE_SCHEME.length);
    const inMemory = location === PGLITE_IN_MEMORY;
    // PGlite creates only the last path segment, so a fresh ./.data/dev would fail.
    if (!inMemory) mkdirSync(location, { recursive: true });
    const client = inMemory ? new PGlite() : new PGlite(location);
    const db = drizzlePglite({ client, schema });
    return {
      db,
      migrate: () => migratePglite(db, { migrationsFolder }),
      close: () => client.close(),
    };
  }
  const pool = new Pool({
    connectionString: url,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    max: poolMax,
  });
  // An idle client losing its connection emits "error" on the pool; unhandled, that would
  // crash the process. The pool discards the client and the next query reconnects.
  pool.on("error", (err) => console.error("postgres pool: idle client error", err));
  const db = drizzlePg({ client: pool, schema });
  return {
    db,
    migrate: () => migratePg(db, { migrationsFolder }),
    close: () => db.$client.end(),
  };
}
