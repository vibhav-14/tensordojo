import { fail, ok } from "@tensordojo/shared";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import type { AppEnv, SessionUser } from "../env.js";
import { cacheByViewer } from "./public-cache.js";

const MAX_AGE_SECONDS = 42;
const VIEWER: SessionUser = {
  id: "u1",
  email: "viewer@example.test",
  name: "Viewer",
  username: null,
  plan: "free",
};

/** A router shaped like the content routers: the session middleware sets `user` first. */
function appFor(user: SessionUser | null) {
  return new Hono<AppEnv>()
    .use(async (c, next) => {
      c.set("user", user);
      await next();
    })
    .use("/r/*", cacheByViewer(MAX_AGE_SECONDS))
    .get("/r/ok", () => ok({ hello: "world" }))
    .get("/r/missing", () => fail("Not found", "NOT_FOUND", 404))
    .get("/r/cookie", () => {
      const res = ok({});
      res.headers.append("Set-Cookie", "s=1; Path=/");
      return res;
    })
    .put("/r/ok", () => ok({}));
}

describe("cacheByViewer", () => {
  // Catches: a visitor's content read never reaching a shared cache, or using the wrong max-age.
  it("lets a shared cache keep an anonymous successful read for the route's max-age", async () => {
    for (const method of ["GET", "HEAD"]) {
      const res = await appFor(null).request("/r/ok", { method });

      expect(res.headers.get("cache-control")).toBe("public, max-age=42");
      expect(res.headers.get("vary")).toContain("Cookie");
    }
  });

  // Catches: a shared cache storing one user's progress, a cookie, a write or an error, and
  // serving it to someone else.
  it.each([
    { name: "a signed-in read", user: VIEWER, method: "GET", path: "/r/ok" },
    { name: "an error", user: null, method: "GET", path: "/r/missing" },
    { name: "a response setting a cookie", user: null, method: "GET", path: "/r/cookie" },
    { name: "a write", user: null, method: "PUT", path: "/r/ok" },
  ])("never stores $name", async ({ user, method, path }) => {
    const res = await appFor(user).request(path, { method });

    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("vary")).toContain("Cookie");
  });
});
