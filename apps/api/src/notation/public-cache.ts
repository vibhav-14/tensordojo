import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.js";

const ANONYMOUS_MAX_AGE_SECONDS = 300;

/**
 * Notation and labs change only on a content seed, so a visitor's successful answer may be
 * cached by anyone for a few minutes. A signed-in answer may carry the session middleware's
 * refresh Set-Cookie (appended after this runs), so it is never stored, and neither is an
 * error. `Vary: Cookie` keeps a shared cache from serving the visitor copy to someone signed in.
 */
export const cacheForVisitors = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  const cacheable = c.res.ok && c.get("user") === null && !c.res.headers.has("set-cookie");
  c.res.headers.set(
    "Cache-Control",
    cacheable ? `public, max-age=${ANONYMOUS_MAX_AGE_SECONDS}` : "private, no-store",
  );
  c.res.headers.append("Vary", "Cookie");
});
