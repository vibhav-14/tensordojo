import { createHash, timingSafeEqual } from "node:crypto";
import { fail } from "@tensordojo/shared";
import { createMiddleware } from "hono/factory";
import { HEALTH_PATH } from "./session.js";

/** The header in which the proxy in front of the API sends ORIGIN_SECRET. */
export const ORIGIN_SECRET_HEADER = "x-origin-secret";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Refuses requests that did not come through our proxy, whose limits and client address header
 * they could otherwise avoid or fake. The host's own health check goes straight to the API, so
 * that path stays open; it tells nothing.
 */
export function requireOriginSecret(secret: string) {
  const expected = digest(secret);
  return createMiddleware(async (c, next) => {
    const sent = digest(c.req.header(ORIGIN_SECRET_HEADER) ?? "");
    if (c.req.path !== HEALTH_PATH && !timingSafeEqual(sent, expected)) {
      return fail("Not found", "NOT_FOUND", 404);
    }
    await next();
  });
}
