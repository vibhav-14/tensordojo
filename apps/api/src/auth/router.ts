import { ok } from "@tensordojo/shared";
import { Hono } from "hono";
import type { AppEnv } from "../env.js";
import { requireUser } from "../middleware/session.js";
import { isGoogleEnabled, type Auth } from "./auth.js";

/**
 * Auth routes, mounted at /api: better-auth's own endpoints under /auth/*, plus
 *  - GET /me          the signed-in user, or 401 AUTH_REQUIRED;
 *  - GET /session     the signed-in user or null, always 200, so the web app can ask
 *                     "who is this?" on every page without logging a failed request;
 *  - GET /auth-config which sign-in methods the web app should offer.
 */
export function authRouter(auth: Auth): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw));
  router.get("/me", requireUser, (c) => ok(c.get("user")));
  router.get("/session", (c) => ok(c.get("user")));
  router.get("/auth-config", () => ok({ google: isGoogleEnabled(auth) }));
  return router;
}
