import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appConfigFromEnv, createApp } from "./app.js";
import { parseEnv } from "./env.js";

const WEB_ORIGIN = "http://localhost:3000";
const app = createApp({ webOrigin: WEB_ORIGIN, exposeErrorDetails: false });

describe("GET /api/health", () => {
  // Catches: health checks failing or returning a shape monitors cannot parse.
  it("returns 200 with the success envelope", async () => {
    const res = await app.request("/api/health");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "success", data: { ok: true } });
  });

  // Catches: the browser blocking credentialed calls from the web app.
  it("allows the web origin with credentials", async () => {
    const res = await app.request("/api/health", { headers: { Origin: WEB_ORIGIN } });

    expect(res.headers.get("access-control-allow-origin")).toBe(WEB_ORIGIN);
    expect(res.headers.get("access-control-allow-credentials")).toBe("true");
  });

  // Catches: any site being able to make credentialed calls to the API.
  it("does not allow other origins", async () => {
    const res = await app.request("/api/health", { headers: { Origin: "https://evil.example" } });

    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("with an origin secret", () => {
  const guarded = createApp({
    webOrigin: WEB_ORIGIN,
    exposeErrorDetails: false,
    originSecret: "the-secret-the-edge-sends-0123456789",
  });
  const ask = (path: string, headers: Record<string, string> = {}) =>
    guarded.request(path, { headers });

  // Catches: someone who finds the API's own address getting around the edge and its limits.
  it("answers only requests that came through the edge", async () => {
    const paths = ["/api/labs", "/api/session", "/api/auth/sign-in/email", "/api//labs"];
    for (const path of paths) {
      expect((await ask(path)).status, path).toBe(404);
      expect((await ask(path, { "x-origin-secret": "wrong" })).status, path).toBe(404);
    }
    const through = { "x-origin-secret": "the-secret-the-edge-sends-0123456789" };
    expect((await ask("/api/labs", through)).status).not.toBe(404);
  });

  // Catches: the host taking the API down because its health check has no secret.
  it("leaves the health check open", async () => {
    expect((await ask("/api/health")).status).toBe(200);
  });
});

describe("CORS", () => {
  // Catches: the browser refusing every non-simple request (JSON POST, cookies) because the
  // preflight on an API route is not answered.
  it("answers a preflight on any /api path for the web origin", async () => {
    const res = await app.request("/api/problems/sigmoid/submit", {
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
    expect(res.headers.get("access-control-allow-methods")).toContain("POST");
  });

  // Catches: the browser hiding Retry-After from the web app on a cross-origin 429.
  it("exposes Retry-After to the web origin", async () => {
    const res = await app.request("/api/health", { headers: { Origin: WEB_ORIGIN } });
    expect(res.headers.get("access-control-expose-headers")).toContain("Retry-After");
  });

  // Catches: WEB_ORIGIN from the environment not reaching CORS, or a trailing slash in it
  // making every browser request fail the origin check.
  it("takes the allowed origin from WEB_ORIGIN", async () => {
    const fromEnv = createApp(appConfigFromEnv(parseEnv({ WEB_ORIGIN: "http://localhost:5173/" })));

    const res = await fromEnv.request("/api/health", {
      headers: { Origin: "http://localhost:5173" },
    });

    expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
  });
});

describe("unknown route", () => {
  // Catches: Hono's plain-text 404 leaking out instead of the error envelope.
  it("returns 404 with the NOT_FOUND error envelope", async () => {
    const res = await app.request("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      status: "error",
      code: "NOT_FOUND",
      message: "Not found",
    });
  });
});

describe("unhandled error", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function appThatThrows(env: Record<string, string>) {
    const failing = createApp(appConfigFromEnv(parseEnv(env)));
    failing.get("/api/boom", () => {
      throw new Error("connect to postgres://admin:hunter2@db failed");
    });
    return failing;
  }

  // Catches: an exception reaching clients as Hono's plain-text 500, or leaking internals
  // (connection strings, stack traces) in production.
  it("returns the INTERNAL envelope without details in production", async () => {
    const res = await appThatThrows({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://u:p@db:5432/app",
      JUDGE_SECRET: "j".repeat(32),
      BETTER_AUTH_SECRET: "a".repeat(32),
    }).request("/api/boom");

    expect(res.status).toBe(500);
    const body = await res.text();
    expect(JSON.parse(body)).toEqual({
      status: "error",
      code: "INTERNAL",
      message: "Internal server error",
    });
    expect(body).not.toContain("hunter2");
    expect(console.error).toHaveBeenCalled();
  });

  // Catches: developers seeing only a generic 500 while debugging locally.
  it("includes the error message outside production", async () => {
    const res = await appThatThrows({}).request("/api/boom");

    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({
      code: "INTERNAL",
      message: expect.stringMatching(/hunter2/),
    });
  });
});

describe("request context", () => {
  it("starts every request anonymous and exposes the injected database", async () => {
    const fakeDb = { marker: "db" } as unknown as import("./db/index.js").Db;
    const withDeps = createApp(
      { webOrigin: WEB_ORIGIN, exposeErrorDetails: false },
      { db: fakeDb },
    );
    withDeps.get("/api/__context", (c) =>
      c.json({ user: c.get("user"), db: c.get("db") === fakeDb }),
    );
    const res = await withDeps.request("/api/__context");
    expect(await res.json()).toEqual({ user: null, db: true });
  });
});
