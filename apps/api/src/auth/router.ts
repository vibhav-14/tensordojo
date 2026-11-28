import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.js";
import { requireUser } from "../middleware/session.js";
import { isGoogleEnabled, type Auth } from "./auth.js";

// Far above any real auth request; stops large bodies before JSON parsing and hashing.
const MAX_AUTH_BODY_BYTES = 16 * 1024;

// Answers about who is signed in are per visitor and change on sign-in and out.
const noStore = createMiddleware(async (c, next) => {
  await next();
  c.res.headers.set("Cache-Control", "no-store");
});

/**
 * Auth routes, mounted at /api: better-auth's own endpoints under /auth/*, plus
 *  - GET /me          the signed-in user, or 401 AUTH_REQUIRED;
 *  - GET /session     the signed-in user or null, always 200, so the web app can ask
 *                     "who is this?" on every page without logging a failed request;
 *  - GET /auth-config which sign-in methods the web app should offer.
 */
export function authRouter(auth: Auth): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use(
    "/auth/*",
    bodyLimit({
      maxSize: MAX_AUTH_BODY_BYTES,
      onError: () => fail("Request body too large", "VALIDATION", 413),
    }),
  );
  router.on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw));
  router.use("/me", noStore);
  router.use("/session", noStore);
  router.get("/me", requireUser, (c) => ok(c.get("user")));
  router.get("/session", (c) => ok(c.get("user")));
  router.get("/auth-config", () => ok({ google: isGoogleEnabled(auth) }));
  return router;
}
