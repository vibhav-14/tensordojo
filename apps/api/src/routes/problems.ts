import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { z } from "zod";
import { getProblemDetail, listProblems } from "../catalogue/queries.js";
import type { AppEnv } from "../env.js";

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 50;
const MAX_QUERY_LENGTH = 100;
const MAX_TAG_LENGTH = 64;
const MAX_COMPANY_LENGTH = 40;
// Far past any real catalogue; keeps the OFFSET a small, safe integer.
const MAX_PAGE = 10_000;

// An empty query parameter (`?difficulty=`) means "no filter", as a cleared form field sends it.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), schema.optional());

// Postgres text cannot hold NUL, so a query containing one would fail as a 500.
const withoutNul = [
  (value: string) => !value.includes("\u0000"),
  "must not contain NUL characters",
] as const;

const listQuerySchema = z.object({
  page: optional(z.coerce.number().int().min(1).max(MAX_PAGE)).transform((v) => v ?? 1),
  pageSize: optional(z.coerce.number().int().min(1).max(MAX_PAGE_SIZE)).transform(
    (v) => v ?? DEFAULT_PAGE_SIZE,
  ),
  difficulty: optional(z.enum(["easy", "medium", "hard"])),
  tag: optional(
    z
      .string()
      .max(MAX_TAG_LENGTH)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be a tag slug"),
  ),
  company: optional(
    z
      .string()
      .max(MAX_COMPANY_LENGTH)
      .refine(...withoutNul),
  ),
  q: optional(
    z
      .string()
      .trim()
      .max(MAX_QUERY_LENGTH)
      .refine(...withoutNul),
  ).transform((v) => v || undefined),
  status: optional(z.enum(["solved", "unsolved"])),
});

export const problemsRouter = new Hono<AppEnv>()
  .get("/", async (c) => {
    const parsed = listQuerySchema.safeParse(c.req.query());
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
      return fail(`Invalid query: ${issues.join("; ")}`, "VALIDATION", 400);
    }
    const userId = c.get("user")?.id ?? null;
    return ok(await listProblems(c.get("db"), parsed.data, userId, c.get("clock")()));
  })
  .get("/:slug", async (c) => {
    const detail = await getProblemDetail(
      c.get("db"),
      c.req.param("slug"),
      c.get("user")?.id ?? null,
      c.get("clock")(),
    );
    return detail ? ok(detail) : fail("Problem not found", "NOT_FOUND", 404);
  });
