import { ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { listCompanies } from "../catalogue/queries.js";
import type { AppEnv } from "../env.js";

export const companiesRouter = new Hono<AppEnv>().get("/", async (c) =>
  ok(await listCompanies(c.get("db"), c.get("clock")())),
);
