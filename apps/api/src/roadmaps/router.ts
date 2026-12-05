import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.js";
import { getRoadmap, getTopicMap, listRoadmaps } from "./queries.js";

const ANONYMOUS_MAX_AGE_SECONDS = 60;

/**
 * Roadmaps and the topic map change only on a content seed, so a visitor's copy may be cached
 * briefly by anyone. A signed-in answer carries that user's progress and must never be stored.
 * `Vary: Cookie` keeps a shared cache from serving the visitor copy to someone signed in.
 * Errors are never cached.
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

/** Public roadmap and topic map API, mounted under /api with one line in app.ts. */
export const roadmapsRouter = new Hono<AppEnv>()
  // Hono's "/roadmaps/*" also matches "/roadmaps" itself, so this covers both roadmap routes.
  .use("/roadmaps/*", cacheByViewer)
  .use("/topic-map", cacheByViewer)
  .get("/roadmaps", async (c) => ok(await listRoadmaps(c.get("db"), c.get("user")?.id ?? null)))
  .get("/roadmaps/:slug", async (c) => {
    const found = await getRoadmap(c.get("db"), c.req.param("slug"), c.get("user")?.id ?? null);
    return found ? ok(found) : fail("Roadmap not found", "NOT_FOUND", 404);
  })
  .get("/topic-map", async (c) => ok(await getTopicMap(c.get("db"), c.get("user")?.id ?? null)));
