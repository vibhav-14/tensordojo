import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env.js";
import { cacheByViewer } from "../middleware/public-cache.js";
import { listNotation } from "./queries.js";

// Notation changes only on a content seed, so a visitor copy may be cached for a few minutes.
const ANONYMOUS_MAX_AGE_SECONDS = 300;
const MAX_QUERY_LENGTH = 100;
const MAX_CATEGORY_LENGTH = 64;

// An empty query parameter (`?category=`) means "no filter", as a cleared form field sends it.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), schema.optional());

const listQuerySchema = z.object({
  // Postgres text cannot hold NUL, so a query containing one would fail as a 500.
  q: optional(
    z
      .string()
      .trim()
      .max(MAX_QUERY_LENGTH)
      .refine((v) => !v.includes("\u0000"), "must not contain NUL characters"),
  ).transform((v) => v || undefined),
  category: optional(
    z
      .string()
      .max(MAX_CATEGORY_LENGTH)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be a category slug"),
  ),
});

/** The notation library's public read API, mounted under /api with one line in app.ts. */
export const notationRouter = new Hono<AppEnv>()
  .use("/notation", cacheByViewer(ANONYMOUS_MAX_AGE_SECONDS))
  .get("/notation", async (c) => {
    const parsed = listQuerySchema.safeParse(c.req.query());
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
      return fail(`Invalid query: ${issues.join("; ")}`, "VALIDATION", 400);
    }
    return ok(await listNotation(c.get("db"), parsed.data));
  });
