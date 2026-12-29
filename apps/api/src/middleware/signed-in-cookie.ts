import { SIGNED_IN_COOKIE } from "@tensordojo/shared";
import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.js";

const SESSION_COOKIE = /^(?:__Secure-)?tensordojo\.session_token=[^;]*/;
const HTTP_ONLY = /;\s*HttpOnly/i;

/**
 * Sets, renews and clears SIGNED_IN_COOKIE with the session cookie, by repeating every session
 * cookie of the answer under that name, with the same lifetime. A session that ended on the
 * server (it expired, or was revoked) takes the cookie with it on the next GET /api/session.
 */
export const signedInCookie = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  const sessions = c.res.headers.getSetCookie().filter((cookie) => SESSION_COOKIE.test(cookie));
  for (const cookie of sessions) {
    const readable = cookie.replace(SESSION_COOKIE, `${SIGNED_IN_COOKIE}=1`).replace(HTTP_ONLY, "");
    c.res.headers.append("Set-Cookie", readable);
  }
  const ended = c.req.path === "/api/session" && c.res.ok && c.get("user") === null;
  if (ended && sessions.length === 0 && getCookie(c, SIGNED_IN_COOKIE) !== undefined) {
    c.res.headers.append("Set-Cookie", `${SIGNED_IN_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`);
  }
});
