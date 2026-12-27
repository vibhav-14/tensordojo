import { handleOAuthUserInfo } from "better-auth/oauth2";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { account, rateLimit, user } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { parseEnv } from "../env.js";
import { createAuth } from "./auth.js";
import {
  authClient,
  cookieFrom,
  createAuthApp,
  nextIp,
  TEST_ENV,
  TEST_PASSWORD,
  uniqueEmail,
} from "./testing.js";

let testDb: TestDb;
let client: ReturnType<typeof authClient>;

beforeAll(async () => {
  testDb = await createTestDb();
  client = authClient(createAuthApp(testDb.db));
});

afterAll(async () => {
  await testDb.close();
});

const post: typeof client.post = (...args) => client.post(...args);
const get: typeof client.get = (...args) => client.get(...args);
const signUp: typeof client.signUp = (...args) => client.signUp(...args);

describe("sign-up", () => {
  // Catches: sign-up succeeding without starting a session, or a session cookie that
  // scripts can read or that is sent on cross-site POSTs.
  it("creates the user and sets an httpOnly, SameSite=Lax session cookie", async () => {
    const { res } = await signUp();

    expect(res.status).toBe(200);
    const sessionCookie = res.headers
      .getSetCookie()
      .find((c) => c.startsWith("tensordojo.session_token="));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toMatch(/HttpOnly/i);
    expect(sessionCookie).toMatch(/SameSite=Lax/i);
  });

  // Catches: the session cookie not being recognised by our own middleware, or /api/me
  // leaking fields beyond the public SessionUser shape.
  it("lets /api/me return the new user on the free plan", async () => {
    const { email, cookie } = await signUp();

    const res = await get("/api/me", cookie);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      status: "success",
      data: { id: expect.any(String), email, name: "Ada Learner", username: null, plan: "free" },
    });
  });

  // Catches: a crafted sign-up body granting itself the paid plan.
  it("signs up on the free plan even when the body asks for pro", async () => {
    const email = uniqueEmail();

    const { res } = await signUp(email, { plan: "pro" });

    expect(res.status).toBe(200);
    const [row] = await testDb.db.select().from(user).where(eq(user.email, email));
    expect(row?.plan).toBe("free");
  });

  // Catches: a crafted sign-up body claiming a username (e.g. impersonating "admin").
  it("refuses a body that sets a username", async () => {
    const email = uniqueEmail();

    const { res } = await signUp(email, { username: "admin" });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "FIELD_NOT_ALLOWED" });
    expect(await testDb.db.select().from(user).where(eq(user.email, email))).toEqual([]);
  });

  // Catches: oversized names or addresses stored and shown back on profiles and pages.
  it.each([
    { field: "name", body: { name: "n".repeat(81) } },
    { field: "email", body: { email: `${"e".repeat(243)}@example.com` } },
  ])("rejects a $field over the limit", async ({ body }) => {
    const email = typeof body.email === "string" ? body.email : uniqueEmail();

    const { res } = await signUp(email, body);

    expect(res.status).toBe(400);
    expect(await testDb.db.select().from(user).where(eq(user.email, email))).toEqual([]);
  });

  // Catches: the limits rejecting values that are exactly at them.
  it("accepts an 80-character name and a 254-character email", async () => {
    const email = `${"e".repeat(242)}@example.com`;

    const { res } = await signUp(email, { name: "n".repeat(80) });

    expect(res.status).toBe(200);
  });

  // Catches: multi-megabyte bodies reaching better-auth's JSON parser and password hasher.
  it("rejects a body over 16 KB with 413", async () => {
    const res = await post("/api/auth/sign-up/email", {
      email: uniqueEmail(),
      password: "p".repeat(17 * 1024),
      name: "Ada Learner",
    });

    expect(res.status).toBe(413);
  });

  // Catches: passwords below the minimum length being accepted.
  it("rejects a password shorter than 8 characters", async () => {
    const res = await post("/api/auth/sign-up/email", {
      email: uniqueEmail(),
      password: "short",
      name: "Ada Learner",
    });

    expect(res.status).toBe(400);
  });
});

describe("endpoints not offered in Phase A", () => {
  // Catches: better-auth endpoints nobody has reviewed for this app staying reachable, e.g.
  // update-user renaming accounts, set-password or link-social attaching credentials, or
  // email endpoints that cannot work without outbound mail.
  it.each([
    ["POST", "/update-user"],
    ["POST", "/get-access-token"],
    ["POST", "/refresh-token"],
    ["GET", "/account-info"],
    ["POST", "/link-social"],
    ["POST", "/unlink-account"],
    ["POST", "/set-password"],
    ["POST", "/send-verification-email"],
    ["GET", "/verify-email"],
    ["POST", "/request-password-reset"],
  ])("%s %s returns 404", async (method, path) => {
    const { cookie } = await signUp();
    const url = `/api/auth${path}`;

    const res =
      method === "GET"
        ? await get(url, cookie)
        : await post(
            url,
            { name: "Renamed", providerId: "google", email: "x@example.com" },
            { cookie },
          );

    expect(res.status).toBe(404);
  });
});

describe("account linking", () => {
  // Catches: email squatting turning into account takeover. Someone signs up unverified with
  // a victim's address; when the victim later signs in with Google, better-auth must not
  // attach their Google identity to the squatter's account. Driven through better-auth's
  // own OAuth handler, since a real Google round trip is not available in tests.
  it("does not link a Google identity to an unverified local account", async () => {
    const { email } = await signUp();
    const context = await createAuth({ db: testDb.db, env: TEST_ENV }).$context;

    const result = await handleOAuthUserInfo(
      { context } as unknown as Parameters<typeof handleOAuthUserInfo>[0],
      {
        userInfo: { id: "google-123", email, emailVerified: true, name: "Victim", image: null },
        account: { providerId: "google", accountId: "google-123" },
      },
    );

    expect(result).toMatchObject({ error: "account not linked" });
    expect(await testDb.db.select().from(account).where(eq(account.providerId, "google"))).toEqual(
      [],
    );
  });
});

describe("sign-in", () => {
  // Catches: credentials not being checked, i.e. any password opening any account.
  it("fails with the wrong password and sets no session", async () => {
    const { email } = await signUp();

    const res = await post("/api/auth/sign-in/email", { email, password: "not the password" });

    expect(res.status).toBe(401);
    expect(cookieFrom(res)).not.toContain("tensordojo.session_token=");
  });

  // Catches: returning users being unable to sign back in.
  it("succeeds with the right password and the new cookie works on /api/me", async () => {
    const { email } = await signUp();

    const res = await post("/api/auth/sign-in/email", { email, password: TEST_PASSWORD });

    expect(res.status).toBe(200);
    const me = await get("/api/me", cookieFrom(res));
    expect(me.status).toBe(200);
  });

  // Catches: the limiter not being enabled, so passwords can be guessed at full speed.
  it("is rate limited per client", async () => {
    const { email } = await signUp();
    const ip = nextIp();
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await post("/api/auth/sign-in/email", { email, password: "wrong" }, { ip });
      statuses.push(res.status);
    }

    expect(statuses).toEqual([401, 401, 401, 429]);
  });

  // Catches: the counts living in one process, so every copy of the API, or a restart, gives a
  // password guesser a fresh start. The full count is written by hand, as another copy would have:
  // better-auth's in-memory store is shared by every instance in this process.
  it("counts in the database, across copies of the API", async () => {
    const { email } = await signUp();
    const [used, fresh] = [nextIp(), nextIp()];
    const attempt = (ip: string) =>
      post("/api/auth/sign-in/email", { email, password: "wrong" }, { ip });
    await attempt(fresh);
    const rows = await testDb.db.select().from(rateLimit);
    const row = rows.find((r) => r.key.includes(fresh))!;
    expect(row.count).toBe(1);
    const key = row.key.replace(fresh, used);
    await testDb.db.insert(rateLimit).values({ ...row, id: "other-copy", key, count: 3 });

    const refused = await attempt(used);
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  // Catches: made-up paths each leaving a row, until the database is full.
  it("stores nothing for paths that do not exist", async () => {
    const before = await testDb.db.$count(rateLimit);
    for (const path of ["/made-up-1", "/callback/made-up", "/sign%2Din/email", "/sign-in/email/"]) {
      expect((await post(`/api/auth${path}`, {})).status, path).toBe(404);
    }
    expect(await testDb.db.$count(rateLimit)).toBe(before);
  });
});

describe("the signed-in cookie", () => {
  const hint = (res: Response) =>
    res.headers.getSetCookie().filter((c) => c.startsWith("tensordojo.signed_in="));

  // Catches: the site never asking who a signed-in learner is, or asking for every visitor, which
  // would wake the API for each of them.
  it("comes and goes with the session, readable by the site", async () => {
    const { res, cookie } = await signUp();
    const [set] = hint(res);
    expect(set).toMatch(/^tensordojo\.signed_in=1;.*Max-Age=[1-9]/);
    expect(set).not.toMatch(/HttpOnly/i);
    expect(hint(await get("/api/session", cookie))).toEqual([]);

    const [cleared] = hint(await post("/api/auth/sign-out", {}, { cookie }));
    expect(cleared).toMatch(/Max-Age=0/);
  });

  // Catches: a session that ended elsewhere leaving the site asking on every page for good.
  it("is cleared when there is no session behind it", async () => {
    const [cleared] = hint(await get("/api/session", "tensordojo.signed_in=1"));
    expect(cleared).toMatch(/^tensordojo\.signed_in=;.*Max-Age=0/);
    expect(hint(await get("/api/session"))).toEqual([]);
  });

  it("is not a session", async () => {
    expect((await get("/api/me", "tensordojo.signed_in=1")).status).toBe(401);
  });
});

describe("sign-out", () => {
  // Catches: sign-out clearing the cookie but leaving the session valid server side.
  it("ends the session, so the old cookie gets 401 from /api/me", async () => {
    const { cookie } = await signUp();

    const res = await post("/api/auth/sign-out", {}, { cookie });

    expect(res.status).toBe(200);
    const me = await get("/api/me", cookie);
    expect(me.status).toBe(401);
  });
});

describe("origin check", () => {
  // Catches: another site signing a visitor up or in to an account of the attacker's
  // choosing (login CSRF), or ending their session.
  it.each([
    { action: "sign-up", path: "/api/auth/sign-up/email", needsSession: false },
    { action: "sign-out", path: "/api/auth/sign-out", needsSession: true },
  ])("rejects a $action POST from an untrusted origin", async ({ path, needsSession }) => {
    const cookie = needsSession ? (await signUp()).cookie : undefined;
    const email = uniqueEmail();

    const res = await post(
      path,
      { email, password: TEST_PASSWORD, name: "Mallory" },
      { origin: "https://evil.example", cookie },
    );

    expect(res.status).toBe(403);
    expect(await testDb.db.select().from(user).where(eq(user.email, email))).toEqual([]);
    if (cookie) expect((await get("/api/me", cookie)).status).toBe(200);
  });
});

describe("auth config", () => {
  // Catches: the web app offering a Google button that cannot work, or hiding it when
  // Google is configured.
  it.each([
    { google: false, extra: {} },
    { google: true, extra: { GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" } },
    { google: false, extra: { GOOGLE_CLIENT_ID: "id" } },
  ])("reports google=$google for $extra", async ({ google, extra }) => {
    const configured = createAuthApp(testDb.db, parseEnv(extra));

    const res = await configured.request("/api/auth-config");

    expect(await res.json()).toEqual({ status: "success", data: { google } });
  });
});
