import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.js";
import { requireUser } from "../middleware/session.js";
import { AUTH_BASE_PATH, isGoogleEnabled, type Auth } from "./auth.js";

// Far above any real auth request; stops large bodies before JSON parsing and hashing.
const MAX_AUTH_BODY_BYTES = 16 * 1024;

// Answers about who is signed in are per visitor and change on sign-in and out.
const noStore = createMiddleware(async (c, next) => {
  await next();
  c.res.headers.set("Cache-Control", "no-store");
});

/**
 * better-auth's own paths. It stores a count per address and path before it looks whether the path
 * exists, so without this check made-up paths would fill the database.
 */
function knownAuthPaths(auth: Auth): Set<string> {
  const paths = Object.values(auth.api).map((endpoint) => endpoint.path);
  const fixed = paths.filter((path): path is string => path !== undefined && !path.includes(":"));
  return new Set([...fixed, "/callback/google"].map((path) => AUTH_BASE_PATH + path));
}

/**
 * Auth routes, mounted at /api: better-auth's own endpoints under /auth/*, plus
 *  - GET /me          the signed-in user, or 401 AUTH_REQUIRED;
 *  - GET /session     the signed-in user or null, always 200, so the web app can ask
 *                     "who is this?" on every page without logging a failed request;
 *  - GET /auth-config which sign-in methods the web app should offer.
 */
export function authRouter(auth: Auth): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  const authPaths = knownAuthPaths(auth);
  router.use(
    "/auth/*",
    bodyLimit({
      maxSize: MAX_AUTH_BODY_BYTES,
      onError: () => fail("Request body too large", "VALIDATION", 413),
    }),
  );
  router.on(["GET", "POST"], "/auth/*", async (c) => {
    if (!authPaths.has(new URL(c.req.url).pathname)) return c.notFound();
    const res = await auth.handler(c.req.raw);
    const retryAfter = res.headers.get("X-Retry-After");
    if (res.status === 429 && retryAfter !== null) res.headers.set("Retry-After", retryAfter);
    return res;
  });
  router.use("/me", noStore);
  router.use("/session", noStore);
  router.get("/me", requireUser, (c) => ok(c.get("user")));
  router.get("/session", (c) => ok(c.get("user")));
  router.get("/auth-config", () => ok({ google: isGoogleEnabled(auth) }));
  return router;
}
