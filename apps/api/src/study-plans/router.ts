import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env.js";
import { cacheByViewer } from "../middleware/public-cache.js";
import { getStudyPlan, listStudyPlans } from "./queries.js";

// Plans change only on a content seed; a signed-in copy carries that user's solved counts.
const ANONYMOUS_MAX_AGE_SECONDS = 60;

/** Public study plan API, mounted under /api with one line in app.ts. */
export const studyPlansRouter = new Hono<AppEnv>()
  // Hono's "/study-plans/*" also matches "/study-plans" itself, so this covers both routes.
  .use("/study-plans/*", cacheByViewer(ANONYMOUS_MAX_AGE_SECONDS))
  .get("/study-plans", async (c) =>
    ok(await listStudyPlans(c.get("db"), c.get("user")?.id ?? null, c.get("clock")())),
  )
  .get("/study-plans/:slug", async (c) => {
    const plan = await getStudyPlan(
      c.get("db"),
      c.req.param("slug"),
      c.get("user")?.id ?? null,
      c.get("clock")(),
    );
    return plan ? ok(plan) : fail("Study plan not found", "NOT_FOUND", 404);
  });
