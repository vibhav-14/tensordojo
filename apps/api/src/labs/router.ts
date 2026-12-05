import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env.js";
import { cacheByViewer } from "../middleware/public-cache.js";
import { getLab, listLabs } from "./queries.js";

// Labs change only on a content seed, so a visitor copy may be cached for a few minutes.
const ANONYMOUS_MAX_AGE_SECONDS = 300;

/** The labs index's public read API, mounted under /api with one line in app.ts. */
export const labsRouter = new Hono<AppEnv>()
  // Hono's "/labs/*" also matches "/labs" itself, so this covers both routes.
  .use("/labs/*", cacheByViewer(ANONYMOUS_MAX_AGE_SECONDS))
  .get("/labs", async (c) => ok(await listLabs(c.get("db"))))
  .get("/labs/:key", async (c) => {
    const detail = await getLab(c.get("db"), c.req.param("key"));
    return detail ? ok(detail) : fail("Lab not found", "NOT_FOUND", 404);
  });
