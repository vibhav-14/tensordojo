import { defineConfig } from "drizzle-kit";

// Only `drizzle-kit generate` is used; migrations are applied by `pnpm db:migrate`.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
});
