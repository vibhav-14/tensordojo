import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Auth } from "./auth/auth.js";
import { authRouter } from "./auth/router.js";
import { catalogueRouter } from "./catalogue/router.js";
import type { Db } from "./db/index.js";
import { engagementRouter } from "./engagement/router.js";
import type { AppEnv, Env } from "./env.js";
import type { JudgeClient } from "./execution/judge-client.js";
import { executionRouter, type ExecutionRateLimits } from "./execution/router.js";
import { labsRouter } from "./labs/router.js";
import { sessionMiddleware } from "./middleware/session.js";
import { notationRouter } from "./notation/router.js";
import { profilesRouter } from "./profiles/router.js";
import { roadmapsRouter } from "./roadmaps/router.js";
import { studyPlansRouter } from "./study-plans/router.js";
import { studyRouter } from "./study/router.js";

export interface AppConfig {
  /** Browser origin allowed to call the API with cookies. */
  webOrigin: string;
  /** Put an unhandled error's message in the 500 response (never in production). */
  exposeErrorDetails: boolean;
}

/** The app's settings from the validated environment. */
export function appConfigFromEnv(env: Pick<Env, "WEB_ORIGIN" | "NODE_ENV">): AppConfig {
  return { webOrigin: env.WEB_ORIGIN, exposeErrorDetails: env.NODE_ENV !== "production" };
}

/** Services the routes need; tests pass their own (e.g. a PGlite database from createTestDb). */
export interface AppDeps {
  db?: Db;
  /** better-auth instance (createAuth); without it every request stays anonymous. */
  auth?: Auth;
  /** Judge service client (createJudgeClient); without it the run/submit routes are not mounted. */
  judge?: JudgeClient;
  /** Overrides the per-user run/submit rate limits (tests). */
  rateLimits?: ExecutionRateLimits;
}

export function createApp(config: AppConfig, deps: AppDeps = {}): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.use(
    "/api/*",
    cors({
      origin: config.webOrigin,
      credentials: true,
      // Rate-limited responses tell the browser when to retry; the header is not CORS-safelisted.
      exposeHeaders: ["Retry-After"],
    }),
  );

  // Every request starts anonymous; the session middleware (auth slice) replaces `user`.
  app.use("/api/*", async (c, next) => {
    if (deps.db) c.set("db", deps.db);
    c.set("user", null);
    await next();
  });

  // Auth: resolve the session for every /api request, then better-auth and /api/me.
  if (deps.auth) {
    app.use("/api/*", sessionMiddleware(deps.auth));
    app.route("/api", authRouter(deps.auth));
  }

  // Feature routers are mounted below, one line each (e.g. app.route("/api", problemsRouter)).
  app.route("/api", catalogueRouter);
  app.route("/api", studyPlansRouter);
  app.route("/api", engagementRouter());
  if (deps.judge)
    app.route("/api", executionRouter({ judge: deps.judge, rateLimits: deps.rateLimits }));
  app.route("/api", profilesRouter());
  app.route("/api", studyRouter());
  app.route("/api", roadmapsRouter);
  app.route("/api", notationRouter);
  app.route("/api", labsRouter);

  app.get("/api/health", () => ok({ ok: true }));

  app.notFound(() => fail("Not found", "NOT_FOUND", 404));

  app.onError((err, c) => {
    console.error(`unhandled error on ${c.req.method} ${c.req.path}`, err);
    const message = config.exposeErrorDetails ? err.message : "Internal server error";
    return fail(message, "INTERNAL", 500);
  });

  return app;
}
