// Test helpers for the profiles slice: an app wired like createApp with a pinned clock, and
// small problem fixtures (faster than seeding the real content tree).
import type { Difficulty } from "@tensordojo/shared";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { createAuth } from "../auth/auth.js";
import { authRouter } from "../auth/router.js";
import { authClient, TEST_ENV } from "../auth/testing.js";
import { problem, type Db } from "../db/index.js";
import type { AppEnv } from "../env.js";
import { sessionMiddleware } from "../middleware/session.js";
import { profilesRouter } from "./router.js";

/** createApp's middleware chain and auth, with the profiles router on the given clock. */
export function profilesApp(db: Db, now: () => Date = () => new Date()) {
  const auth = createAuth({ db, env: TEST_ENV });
  const app = new Hono<AppEnv>();
  app.use("/api/*", async (c, next) => {
    c.set("db", db);
    c.set("user", null);
    await next();
  });
  app.use("/api/*", sessionMiddleware(auth));
  app.route("/api", authRouter(auth));
  app.route("/api", profilesRouter({ now }));
  return app;
}

export interface ProblemSpec {
  slug: string;
  difficulty: Difficulty;
  archived?: boolean;
}

/** Inserts minimal problems and returns their ids by slug. Titles are the slug, capitalised. */
export async function insertProblems(db: Db, specs: ProblemSpec[]): Promise<Map<string, string>> {
  const rows = await db
    .insert(problem)
    .values(
      specs.map((s) => ({
        slug: s.slug,
        title: titleOf(s.slug),
        difficulty: s.difficulty,
        statementMd: "statement",
        starterCode: "def f(x):\n    pass\n",
        referenceSolution: "def f(x):\n    return x\n",
        functionMetadata: { name: "f", parameters: [], returns: { type: "int", description: "" } },
        rtol: 0,
        atol: 0,
        isPremium: false,
        relatedSlugs: [],
        contentHash: s.slug,
        isArchived: s.archived ?? false,
      })),
    )
    .returning({ id: problem.id, slug: problem.slug });
  return new Map(rows.map((r) => [r.slug, r.id]));
}

export function titleOf(slug: string): string {
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

/** A new signed-in user through the real sign-up: their cookie, id and email. */
export async function signedInUser(client: ReturnType<typeof authClient>) {
  const { cookie, email } = await client.signUp();
  const res = await client.get("/api/me", cookie);
  const me = (await res.json()) as { data: { id: string } };
  return { cookie, email, id: me.data.id };
}

export async function dataOf<T>(res: Response): Promise<T> {
  const body = (await res.json()) as { status: string; data: T };
  if (body.status !== "success") throw new Error(`expected success, got ${JSON.stringify(body)}`);
  return body.data;
}

/**
 * Session time zones far from UTC either way. Day bucketing that follows the session zone
 * (date_trunc on a timestamptz, ::date without "at time zone 'UTC'") gives different days
 * under them, so tests re-run their assertions in each.
 */
export const NON_UTC_ZONES = ["Pacific/Auckland", "America/Los_Angeles"] as const;

/** Sets the session time zone of the test database's single connection. */
export async function setTimeZone(db: Db, zone: string): Promise<void> {
  await db.execute(sql.raw(`set time zone '${zone.replace(/'/g, "''")}'`));
}
