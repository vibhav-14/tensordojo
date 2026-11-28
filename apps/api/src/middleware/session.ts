import { fail } from "@tensordojo/shared";
import { createMiddleware } from "hono/factory";
import type { Auth } from "../auth/auth.js";
import type { AppEnv, SessionUser } from "../env.js";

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
 */
export function sessionMiddleware(auth: Auth) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const { headers, response } = await auth.api.getSession({
      headers: c.req.raw.headers,
      returnHeaders: true,
    });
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
