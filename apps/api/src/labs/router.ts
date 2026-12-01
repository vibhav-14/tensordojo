import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env.js";
import { publicContentCache } from "../notation/public-cache.js";
import { getLab, listLabs } from "./queries.js";

/** The labs index's public read API, mounted under /api with one line in app.ts. */
export const labsRouter = new Hono<AppEnv>()
  // Hono's "/labs/*" also matches "/labs" itself, so this covers both routes.
  .use("/labs/*", publicContentCache)
  .get("/labs", async (c) => ok(await listLabs(c.get("db"))))
  .get("/labs/:key", async (c) => {
    const detail = await getLab(c.get("db"), c.req.param("key"));
    return detail ? ok(detail) : fail("Lab not found", "NOT_FOUND", 404);
  });
