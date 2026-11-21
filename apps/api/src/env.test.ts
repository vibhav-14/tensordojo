import { describe, expect, it } from "vitest";
import { EnvError, parseEnv } from "./env.js";

const PRODUCTION = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://u:p@db:5432/app",
  JUDGE_SECRET: "judge-secret",
  BETTER_AUTH_SECRET: "auth-secret",
};

describe("parseEnv", () => {
  // Catches: local dev and tests refusing to start without a hand-written .env.
  it("applies development defaults to an empty environment", () => {
    const env = parseEnv({});
    expect(env).toMatchObject({
      NODE_ENV: "development",
      PORT: 4000,
      WEB_ORIGIN: "http://localhost:3000",
      JUDGE_URL: "http://127.0.0.1:4100",
      BETTER_AUTH_URL: "http://localhost:4000",
    });
    expect(env.DATABASE_URL).toMatch(/^postgresql:\/\//);
    expect(env.JUDGE_SECRET).not.toBe("");
    expect(env.BETTER_AUTH_SECRET).not.toBe("");
    expect(env.REDIS_URL).toBeUndefined();
  });

  // Catches: a production deploy silently signing sessions with the published dev secret.
  it.each(["DATABASE_URL", "JUDGE_SECRET", "BETTER_AUTH_SECRET"])(
    "fails in production when %s is missing",
    (key) => {
      expect(() => parseEnv({ ...PRODUCTION, [key]: undefined })).toThrow(EnvError);
      expect(() => parseEnv({ ...PRODUCTION, [key]: "" })).toThrow(key);
    },
  );

  // Catches: a valid production config being rejected or its values replaced by defaults.
  it("accepts a complete production environment as given", () => {
    const env = parseEnv({ ...PRODUCTION, PORT: "8080" });
    expect(env).toMatchObject({ ...PRODUCTION, PORT: 8080 });
  });

  // Catches: a deploy running against an embedded single-process database file.
  it("rejects a pglite:// DATABASE_URL in production", () => {
    expect(() => parseEnv({ ...PRODUCTION, DATABASE_URL: "pglite://./.data/dev" })).toThrow(
      /DATABASE_URL/,
    );
    expect(parseEnv({ DATABASE_URL: "pglite://./.data/dev" }).DATABASE_URL).toBe(
      "pglite://./.data/dev",
    );
  });

  // Catches: a typo in a URL surfacing later as a confusing connection error.
  it("rejects a malformed URL naming the variable", () => {
    expect(() => parseEnv({ JUDGE_URL: "not a url" })).toThrow(/JUDGE_URL/);
  });
});
