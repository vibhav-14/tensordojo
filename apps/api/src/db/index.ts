import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema/index.js";

export { schema };
export * from "./schema/index.js";

/** A Drizzle database over the app schema, whether backed by node-postgres or PGlite. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/** Connects to Postgres through a connection pool; call `db.$client.end()` on shutdown. */
export function createDb(url: string) {
  return drizzle({ client: new Pool({ connectionString: url }), schema });
}
