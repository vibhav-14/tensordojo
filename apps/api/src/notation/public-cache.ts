import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.js";

const PUBLIC_MAX_AGE_SECONDS = 300;

/**
 * Notation and labs change only on a content seed and hold nothing about the viewer, so any
 * cache may keep a successful answer for a few minutes, signed in or not. Vary: Cookie keeps
 * a shared cache honest should a viewer-specific field ever be added. Errors are never cached.
 */
export const publicContentCache = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  c.res.headers.set(
    "Cache-Control",
    c.res.ok ? `public, max-age=${PUBLIC_MAX_AGE_SECONDS}` : "no-store",
  );
  c.res.headers.append("Vary", "Cookie");
});
