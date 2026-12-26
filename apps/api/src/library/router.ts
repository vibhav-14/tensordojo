import { ok } from "@tensordojo/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env.js";
import { cacheByViewer } from "../middleware/public-cache.js";
import { listLibrary } from "./queries.js";

// Readings change only on a content seed, so a visitor copy may be cached for a few minutes.
const ANONYMOUS_MAX_AGE_SECONDS = 300;

/** GET /api/library: every reading live lessons cite, by course and work. Mounted under /api. */
export const libraryRouter = new Hono<AppEnv>()
  .use("/library", cacheByViewer(ANONYMOUS_MAX_AGE_SECONDS))
  .get("/library", async (c) => ok(await listLibrary(c.get("db"))));
