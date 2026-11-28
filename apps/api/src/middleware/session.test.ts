import { ok } from "@tensordojo/shared";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { authClient, createAuthApp } from "../auth/testing.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { requireUser } from "./session.js";

const DAY_MS = 24 * 60 * 60 * 1000;

let testDb: TestDb;
let client: ReturnType<typeof authClient>;

beforeAll(async () => {
  testDb = await createTestDb();
  const app = createAuthApp(testDb.db);
  // A protected route the way feature slices will declare one.
  app.get("/api/__protected", requireUser, (c) => ok({ userId: c.get("user").id }));
  client = authClient(app);
});

afterAll(async () => {
  await testDb.close();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("requireUser", () => {
  // Catches: a protected route answering anonymous callers, or answering with a shape
  // clients cannot branch on.
  it("returns 401 AUTH_REQUIRED without a session", async () => {
    const res = await client.get("/api/__protected");

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      status: "error",
      code: "AUTH_REQUIRED",
      message: expect.any(String),
    });
  });

  // Catches: the session middleware not populating `user` for feature routes.
  it("lets a signed-in request through with its user", async () => {
    const { cookie, res: signUpRes } = await client.signUp();
    const { user } = (await signUpRes.json()) as { user: { id: string } };

    const res = await client.get("/api/__protected", cookie);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "success", data: { userId: user.id } });
  });

  // Catches: /api/me being reachable anonymously.
  it("guards /api/me", async () => {
    const res = await client.get("/api/me");

    expect(res.status).toBe(401);
  });
});

describe("sessionMiddleware", () => {
  // Catches: a tampered or stale cookie crashing every request with a 500.
  it("treats a garbage session cookie as anonymous", async () => {
    const cookie = "tensordojo.session_token=not-a-real-token.bad-signature";

    const session = await client.get("/api/session", cookie);
    const me = await client.get("/api/me", cookie);

    expect(session.status).toBe(200);
    expect(await session.json()).toEqual({ status: "success", data: null });
    expect(me.status).toBe(401);
  });

  // Catches: the web app's per-page session probe failing (and logging a browser error)
  // for visitors who are not signed in.
  it("/api/session returns null when signed out and the user when signed in", async () => {
    const { email, cookie } = await client.signUp();

    const anonymous = await client.get("/api/session");
    const signedIn = await client.get("/api/session", cookie);

    expect(anonymous.status).toBe(200);
    expect(await anonymous.json()).toEqual({ status: "success", data: null });
    expect(await signedIn.json()).toMatchObject({ status: "success", data: { email } });
  });

  // Catches: better-auth extending an active session in the database while the refreshed
  // cookie is dropped, so the browser's cookie still expires and active users are signed out.
  it("passes on the refreshed session cookie", async () => {
    const { cookie } = await client.signUp();
    // Past better-auth's one-day update age, inside the seven-day expiry.
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 2 * DAY_MS });

    const res = await client.get("/api/session", cookie);

    expect(res.status).toBe(200);
    const refreshed = res.headers
      .getSetCookie()
      .find((c) => c.startsWith("tensordojo.session_token="));
    expect(refreshed).toBeDefined();
  });

  // Catches: the middleware's own session refresh being appended after better-auth's sign-out
  // response, so the browser keeps the old session cookie instead of clearing it.
  it("lets sign-out clear an aged session's cookie", async () => {
    const { cookie } = await client.signUp();
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 2 * DAY_MS });

    const res = await client.post("/api/auth/sign-out", {}, { cookie });

    expect(res.status).toBe(200);
    const sessionCookies = res.headers
      .getSetCookie()
      .filter((c) => c.startsWith("tensordojo.session_token="));
    expect(sessionCookies).toHaveLength(1);
    expect(sessionCookies[0]).toMatch(/Max-Age=0/i);
  });
});

describe("caching", () => {
  // Catches: a shared cache or the browser serving one visitor's identity to another, or a
  // stale "signed out" answer after signing in.
  it.each(["/api/session", "/api/me"])("%s is sent with Cache-Control: no-store", async (path) => {
    const { cookie } = await client.signUp();

    const signedIn = await client.get(path, cookie);
    const anonymous = await client.get(path);

    expect(signedIn.headers.get("cache-control")).toBe("no-store");
    expect(anonymous.headers.get("cache-control")).toBe("no-store");
  });
});

describe("when the session store fails", () => {
  let brokenDb: TestDb;
  let broken: ReturnType<typeof authClient>;
  let cookie: string;

  beforeAll(async () => {
    brokenDb = await createTestDb();
    broken = authClient(createAuthApp(brokenDb.db));
    ({ cookie } = await broken.signUp());
    await brokenDb.close();
  });

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Catches: a database outage surfacing as a generic 500, or as a silent "signed out" that
  // makes signed-in users think their session is gone.
  it("answers 503 UNAVAILABLE and logs the cause", async () => {
    const res = await broken.get("/api/session", cookie);

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      status: "error",
      code: "UNAVAILABLE",
      message: expect.any(String),
    });
    expect(console.error).toHaveBeenCalled();
  });

  // Catches: health checks failing (and the orchestrator restarting the API) just because
  // a probe carried a cookie while the session lookup was down.
  it("leaves /api/health alone", async () => {
    const res = await broken.get("/api/health", cookie);

    expect(res.status).toBe(200);
  });
});
