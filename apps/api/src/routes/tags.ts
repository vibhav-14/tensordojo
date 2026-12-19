import { ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { listTags } from "../catalogue/queries.js";
import type { AppEnv } from "../env.js";

export const tagsRouter = new Hono<AppEnv>().get("/", async (c) =>
  ok(await listTags(c.get("db"), c.get("clock")())),
);
