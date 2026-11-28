import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { user } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { parseEnv } from "../env.js";
import {
  authClient,
  cookieFrom,
  createAuthApp,
  nextIp,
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

  // Catches: a signed-in user upgrading themselves through better-auth's update-user endpoint.
  it.each([{ plan: "pro" }, { username: "admin" }])(
    "refuses update-user setting %o",
    async (field) => {
      const { email, cookie } = await signUp();

      const res = await post("/api/auth/update-user", field, { cookie });

      expect(res.status).toBe(400);
      const [row] = await testDb.db.select().from(user).where(eq(user.email, email));
      expect(row).toMatchObject({ plan: "free", username: null });
    },
  );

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
