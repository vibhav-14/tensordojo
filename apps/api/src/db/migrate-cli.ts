// Applies pending migrations to DATABASE_URL. Lives in src so it is compiled to
// dist: production runs `node dist/db/migrate-cli.js` with no dev dependencies,
// and needs only DATABASE_URL.
import { getDatabaseUrl } from "../env.js";
import { createDb } from "./index.js";

const { migrate, close } = createDb(getDatabaseUrl());
try {
  await migrate();
  console.log("migrations applied");
} finally {
  await close();
}
