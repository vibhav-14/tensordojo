import { fail } from "@tensordojo/shared";
import { createMiddleware } from "hono/factory";
import { AUTH_BASE_PATH, type Auth } from "../auth/auth.js";
import type { AppEnv, SessionUser } from "../env.js";

export const HEALTH_PATH = "/api/health";

type AuthUser = NonNullable<Awaited<ReturnType<Auth["api"]["getSession"]>>>["user"];

/** The public shape of a signed-in user; nothing else from the session leaves the API. */
export function toSessionUser(user: AuthUser): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    username: user.username ?? null,
    plan: user.plan === "pro" ? "pro" : "free",
  };
}

/**
 * Sets `user` from the request's session cookie, or null when there is none or it is invalid.
 * Cookies better-auth sets while reading (a session refresh) are passed on to the response.
 * Skipped for better-auth's own routes (they manage the session cookie themselves, and a
 * refresh appended after, say, sign-out would put the old cookie back) and for the health
 * check, which must not depend on the session store. If the store fails, the request gets
 * 503 UNAVAILABLE rather than being treated as signed out.
 */
export function sessionMiddleware(auth: Auth) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (c.req.path.startsWith(`${AUTH_BASE_PATH}/`) || c.req.path === HEALTH_PATH) return next();
    let session;
    try {
      session = await auth.api.getSession({ headers: c.req.raw.headers, returnHeaders: true });
    } catch (error) {
      console.error(`session lookup failed on ${c.req.method} ${c.req.path}`, error);
      return fail("Sign-in is unavailable right now. Try again shortly.", "UNAVAILABLE", 503);
    }
    const { headers, response } = session;
    c.set("user", response ? toSessionUser(response.user) : null);
    await next();
    for (const cookie of headers.getSetCookie()) c.res.headers.append("set-cookie", cookie);
  });
}

/** Rejects the request with 401 AUTH_REQUIRED unless the session middleware found a user. */
export const requireUser = createMiddleware<AppEnv & { Variables: { user: SessionUser } }>(
  async (c, next) => {
    if (!c.get("user")) return fail("Sign in to continue", "AUTH_REQUIRED", 401);
    await next();
  },
);
