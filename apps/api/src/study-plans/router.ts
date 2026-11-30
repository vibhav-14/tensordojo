import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.js";
import { getStudyPlan, listStudyPlans } from "./queries.js";

const ANONYMOUS_MAX_AGE_SECONDS = 60;

/**
 * Plans change only on a content seed, so a visitor's copy may be cached briefly by anyone.
 * A signed-in answer carries that user's solved counts and must never be stored. `Vary:
 * Cookie` keeps a shared cache from serving the visitor copy to someone signed in. Errors are
 * never cached.
 */
const cacheByViewer = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  const cacheable = c.res.ok && c.get("user") === null;
  c.res.headers.set(
    "Cache-Control",
    cacheable ? `public, max-age=${ANONYMOUS_MAX_AGE_SECONDS}` : "private, no-store",
  );
  c.res.headers.append("Vary", "Cookie");
});

/** Public study plan API, mounted under /api with one line in app.ts. */
export const studyPlansRouter = new Hono<AppEnv>()
  // Hono's "/study-plans/*" also matches "/study-plans" itself, so this covers both routes.
  .use("/study-plans/*", cacheByViewer)
  .get("/study-plans", async (c) =>
    ok(await listStudyPlans(c.get("db"), c.get("user")?.id ?? null)),
  )
  .get("/study-plans/:slug", async (c) => {
    const plan = await getStudyPlan(c.get("db"), c.req.param("slug"), c.get("user")?.id ?? null);
    return plan ? ok(plan) : fail("Study plan not found", "NOT_FOUND", 404);
  });
