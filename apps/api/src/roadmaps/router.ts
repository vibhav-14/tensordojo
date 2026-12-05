import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env.js";
import { cacheByViewer } from "../middleware/public-cache.js";
import { getRoadmap, getTopicMap, listRoadmaps } from "./queries.js";

// Roadmaps and the topic map change only on a content seed; a signed-in copy carries progress.
const ANONYMOUS_MAX_AGE_SECONDS = 60;
const publicCache = cacheByViewer(ANONYMOUS_MAX_AGE_SECONDS);

/** Public roadmap and topic map API, mounted under /api with one line in app.ts. */
export const roadmapsRouter = new Hono<AppEnv>()
  // Hono's "/roadmaps/*" also matches "/roadmaps" itself, so this covers both roadmap routes.
  .use("/roadmaps/*", publicCache)
  .use("/topic-map", publicCache)
  .get("/roadmaps", async (c) => ok(await listRoadmaps(c.get("db"), c.get("user")?.id ?? null)))
  .get("/roadmaps/:slug", async (c) => {
    const found = await getRoadmap(c.get("db"), c.req.param("slug"), c.get("user")?.id ?? null);
    return found ? ok(found) : fail("Roadmap not found", "NOT_FOUND", 404);
  })
  .get("/topic-map", async (c) => ok(await getTopicMap(c.get("db"), c.get("user")?.id ?? null)));
