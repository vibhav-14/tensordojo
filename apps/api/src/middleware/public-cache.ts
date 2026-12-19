import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.js";

const CACHEABLE_METHODS = new Set(["GET", "HEAD"]);

/**
 * Cache-Control for routes whose visitor answer is the same for everyone (content that changes
 * only on a seed). A successful anonymous read may sit in any cache for `anonymousMaxAgeSeconds`.
 * Everything else is `private, no-store`: a signed-in answer (it carries that user's progress, and
 * the session middleware may append a refresh Set-Cookie after this runs), a response already
 * setting a cookie, a write, and an error. `Vary: Cookie` keeps a shared cache from serving the
 * visitor copy to someone signed in.
 */
export function cacheByViewer(anonymousMaxAgeSeconds: number) {
  return createMiddleware<AppEnv>(async (c, next) => {
    await next();
    const cacheable =
      CACHEABLE_METHODS.has(c.req.method) &&
      // A 304 revalidates a cacheable answer, so it keeps the same header.
      (c.res.ok || c.res.status === 304) &&
      c.get("user") === null &&
      !c.res.headers.has("set-cookie");
    c.res.headers.set(
      "Cache-Control",
      cacheable ? `public, max-age=${anonymousMaxAgeSeconds}` : "private, no-store",
    );
    c.res.headers.append("Vary", "Cookie");
  });
}
