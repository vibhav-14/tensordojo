// The auth stack configured as production runs it.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb, type TestDb } from "../db/testing.js";
import { EnvError, parseEnv } from "../env.js";
import { createAuth } from "./auth.js";
import { authClient, createAuthApp, nextIp } from "./testing.js";

// better-auth reads NODE_ENV once at import (e.g. outside production it falls back to a
// localhost client IP), so it must be set before the imports above run; vi.hoisted does that.
vi.hoisted(() => {
  process.env.NODE_ENV = "production";
});

const WEB_ORIGIN = "https://tensordojo.example";
const PRODUCTION = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://app:app@db:5432/app",
  JUDGE_SECRET: "judge-secret-for-tests-0123456789abcdef",
  BETTER_AUTH_SECRET: "Kq3v9Zt1Lw8Rb2Ny6Hc4Jm7Pd0Xs5Fg-auth-tests",
  WEB_ORIGIN,
  BETTER_AUTH_URL: "https://api.tensordojo.example",
};
const env = parseEnv({ ...PRODUCTION, TRUSTED_IP_HEADER: "x-real-ip" });
const SESSION_COOKIE = "__Secure-tensordojo.session_token=";

let testDb: TestDb;
let client: ReturnType<typeof authClient>;

beforeAll(async () => {
  testDb = await createTestDb();
  client = authClient(createAuthApp(testDb.db, env), {
    webOrigin: WEB_ORIGIN,
    ipHeader: "x-real-ip",
  });
});

afterAll(async () => {
  await testDb.close();
});

describe("client IP for rate limiting", () => {
  // Catches: a production deploy where better-auth cannot tell clients apart, so every
  // visitor shares one sign-in bucket and a few bad attempts lock everyone out.
  it("refuses to start in production without a trusted IP source", () => {
    const bare = parseEnv(PRODUCTION);

    expect(() => createAuth({ db: testDb.db, env: bare })).toThrow(EnvError);
    expect(() => createAuth({ db: testDb.db, env: bare })).toThrow(/TRUSTED_IP_HEADER/);
  });

  it.each([
    { TRUSTED_IP_HEADER: "cf-connecting-ip" },
    { TRUSTED_PROXIES: "10.0.0.0/24, 192.0.2.10" },
    { RATE_LIMIT_SHARED_BUCKET_OK: "1" },
  ])("starts in production with %o", (extra) => {
    expect(() =>
      createAuth({ db: testDb.db, env: parseEnv({ ...PRODUCTION, ...extra }) }),
    ).not.toThrow();
  });

  // Catches: the configured header being ignored, so clients are not limited separately.
  it("limits each client by the trusted header", async () => {
    const { email } = await client.signUp();
    const attacker = nextIp();
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await client.post(
        "/api/auth/sign-in/email",
        { email, password: "wrong" },
        { ip: attacker },
      );
      statuses.push(res.status);
    }
    const bystander = await client.post("/api/auth/sign-in/email", { email, password: "wrong" });

    expect(statuses).toEqual([401, 401, 401, 429]);
    expect(bystander.status).toBe(401);
  });

  // Catches: a client escaping the limit by sending a different X-Forwarded-For each time.
  it("does not trust a client-supplied x-forwarded-for", async () => {
    const { email } = await client.signUp();
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await client.post(
        "/api/auth/sign-in/email",
        { email, password: "wrong" },
        { ip: null, headers: { "x-forwarded-for": nextIp() } },
      );
      statuses.push(res.status);
    }

    expect(statuses.at(-1)).toBe(429);
  });
});

describe("production cookies and CORS", () => {
  // Catches: the session cookie sent over plain HTTP, or settable by a sibling subdomain.
  it("sets a __Secure- prefixed, Secure, HttpOnly, SameSite=Lax session cookie", async () => {
    const { res } = await client.signUp();

    expect(res.status).toBe(200);
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith(SESSION_COOKIE));
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/;\s*Secure/i);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  // Catches: the site not finding out about a sign-in in production, where the names differ.
  it("sets the signed-in cookie without the prefix", async () => {
    const { res } = await client.signUp();
    const cookies = res.headers.getSetCookie();
    expect(cookies.some((c) => c.startsWith("tensordojo.signed_in=1;"))).toBe(true);
  });

  // Catches: the prefixed cookie not being read back, so production users never stay signed in.
  it("recognises the prefixed cookie on /api/me", async () => {
    const { cookie } = await client.signUp();

    const res = await client.get("/api/me", cookie);

    expect(res.status).toBe(200);
  });

  // Catches: the browser refusing the web app's credentialed auth calls in production.
  it("answers the CORS preflight for the web origin with credentials", async () => {
    const res = await createAuthApp(testDb.db, env).request("/api/auth/sign-in/email", {
      method: "OPTIONS",
      headers: {
        Origin: WEB_ORIGIN,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });

    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(WEB_ORIGIN);
    expect(res.headers.get("access-control-allow-credentials")).toBe("true");
  });
});
