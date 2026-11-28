import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AppEnv, Env } from "./env.js";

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

export function createApp(config: AppConfig): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.use("/api/*", cors({ origin: config.webOrigin, credentials: true }));

  app.get("/api/health", () => ok({ ok: true }));

  app.notFound(() => fail("Not found", "NOT_FOUND", 404));

  app.onError((err, c) => {
    console.error(`unhandled error on ${c.req.method} ${c.req.path}`, err);
    const message = config.exposeErrorDetails ? err.message : "Internal server error";
    return fail(message, "INTERNAL", 500);
  });

  return app;
}
