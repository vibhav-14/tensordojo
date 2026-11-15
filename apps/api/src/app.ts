import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { cors } from "hono/cors";

export interface AppConfig {
  /** Browser origin allowed to call the API with cookies. */
  webOrigin: string;
}

export function createApp(config: AppConfig): Hono {
  const app = new Hono();

  app.use("/api/*", cors({ origin: config.webOrigin, credentials: true }));

  app.get("/api/health", () => ok({ ok: true }));

  app.notFound(() => fail("Not found", "NOT_FOUND", 404));

  return app;
}
