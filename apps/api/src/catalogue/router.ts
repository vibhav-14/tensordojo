import { Hono } from "hono";
import type { AppEnv } from "../env.js";
import { companiesRouter } from "../routes/companies.js";
import { problemsRouter } from "../routes/problems.js";
import { tagsRouter } from "../routes/tags.js";

/** The catalogue's public read API, mounted under /api with one line in app.ts. */
export const catalogueRouter = new Hono<AppEnv>()
  .route("/problems", problemsRouter)
  .route("/tags", tagsRouter)
  .route("/companies", companiesRouter);
