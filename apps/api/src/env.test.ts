import { readFileSync } from "node:fs";
import { parseEnv as parseEnvFile } from "node:util";
import { describe, expect, it } from "vitest";
import { EnvError, getDatabaseUrl, isLocalUrl, parseEnv } from "./env.js";

const SECRET = "x".repeat(32);
const PRODUCTION = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://u:p@db:5432/app",
  JUDGE_URL: "https://judge.tensordojo.example",
  JUDGE_SECRET: `judge-${SECRET}`,
  BETTER_AUTH_SECRET: `auth-${SECRET}`,
  WEB_ORIGIN: "https://tensordojo.example",
  BETTER_AUTH_URL: "https://api.tensordojo.example",
};

describe("parseEnv", () => {
  // Catches: local dev and tests refusing to start without a hand-written .env.
  it("applies development defaults to an empty environment", () => {
    const env = parseEnv({});
    expect(env).toMatchObject({
      NODE_ENV: "development",
      HOST: "127.0.0.1",
      PORT: 4000,
      WEB_ORIGIN: "http://localhost:3000",
      JUDGE_URL: "http://127.0.0.1:4100",
      BETTER_AUTH_URL: "http://localhost:4000",
    });
    expect(env.DATABASE_URL).toMatch(/^postgresql:\/\/[^@]+@localhost:/);
    expect(env.BETTER_AUTH_SECRET).not.toBe("");
    expect(env.REDIS_URL).toBeUndefined();
  });

  // Catches: a value left empty in the example file, which everyone copies, stopping the API.
  it("accepts .env.example as it is", () => {
    const example = readFileSync(new URL("../../../.env.example", import.meta.url), "utf8");
    expect(parseEnv(parseEnvFile(example))).toMatchObject({ DATABASE_POOL_MAX: 10, PORT: 4000 });
  });

  // Catches: the API's dev secret drifting from the judge's, so every local run is rejected.
  it("uses the judge's development secret by default", () => {
    expect(parseEnv({}).JUDGE_SECRET).toBe("dev-only-judge-secret");
  });

  // Catches: a production deploy silently signing sessions with the published dev secret.
  it.each(["DATABASE_URL", "JUDGE_SECRET", "BETTER_AUTH_SECRET"])(
    "fails in production when %s is missing",
    (key) => {
      expect(() => parseEnv({ ...PRODUCTION, [key]: undefined })).toThrow(EnvError);
      expect(() => parseEnv({ ...PRODUCTION, [key]: "" })).toThrow(key);
    },
  );

  // Catches: a guessable short secret, or a dev default pasted into production config.
  it.each([
    ["JUDGE_SECRET", "too-short"],
    ["BETTER_AUTH_SECRET", "x".repeat(31)],
    ["JUDGE_SECRET", "dev-only-judge-secret"],
    ["BETTER_AUTH_SECRET", parseEnv({}).BETTER_AUTH_SECRET],
  ])("fails in production when %s is %j", (key, value) => {
    expect(() => parseEnv({ ...PRODUCTION, [key]: value })).toThrow(key);
  });

  // Catches: a deploy without a judge having to make one up, or quietly calling localhost.
  it("needs no judge in production", () => {
    const env = parseEnv({ ...PRODUCTION, JUDGE_URL: undefined, JUDGE_SECRET: undefined });
    expect(env.JUDGE_URL).toBeUndefined();
  });

  it("refuses an ORIGIN_SECRET that could be guessed", () => {
    expect(() => parseEnv({ ...PRODUCTION, ORIGIN_SECRET: "short" })).toThrow(/ORIGIN_SECRET/);
    expect(parseEnv({ ...PRODUCTION, ORIGIN_SECRET: "" }).ORIGIN_SECRET).toBeUndefined();
    expect(parseEnv({ ...PRODUCTION, ORIGIN_SECRET: `${SECRET}\n` }).ORIGIN_SECRET).toBe(SECRET);
  });

  // Catches: a deploy that forgets the secret, letting anyone who finds the API's own address
  // send a new visitor address with every guess at a password.
  it("does not trust the edge's address header without the edge's secret", () => {
    const behindEdge = { ...PRODUCTION, TRUSTED_IP_HEADER: "x-client-ip" };
    expect(() => parseEnv(behindEdge)).toThrow(/ORIGIN_SECRET is missing/);
    expect(parseEnv({ ...behindEdge, ORIGIN_SECRET: SECRET }).ORIGIN_SECRET).toBe(SECRET);
  });

  // Catches: a valid production config being rejected or its values replaced by defaults.
  it("accepts a complete production environment as given", () => {
    const env = parseEnv({ ...PRODUCTION, PORT: "8080", HOST: "0.0.0.0" });
    expect(env).toMatchObject({ ...PRODUCTION, PORT: 8080, HOST: "0.0.0.0" });
  });

  // Catches: a staging box reachable from the internet running on the published dev secrets.
  it.each(["WEB_ORIGIN", "BETTER_AUTH_URL"])(
    "refuses dev default secrets when %s is not local",
    (key) => {
      expect(() => parseEnv({ [key]: "https://staging.example" })).toThrow(/ALLOW_DEV_DEFAULTS/);
      expect(parseEnv({ [key]: "https://staging.example", ALLOW_DEV_DEFAULTS: "1" })).toBeTruthy();
      expect(
        parseEnv({
          [key]: "https://staging.example",
          JUDGE_SECRET: SECRET,
          BETTER_AUTH_SECRET: SECRET,
        }),
      ).toBeTruthy();
    },
  );

  // Catches: a trailing slash in WEB_ORIGIN making CORS reject the real browser origin.
  it("normalises WEB_ORIGIN to a bare origin", () => {
    expect(parseEnv({ WEB_ORIGIN: "http://localhost:3000/" }).WEB_ORIGIN).toBe(
      "http://localhost:3000",
    );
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

describe("getDatabaseUrl", () => {
  // Catches: migrate and seed in production demanding auth and judge secrets they never use.
  it("needs only DATABASE_URL in production", () => {
    expect(getDatabaseUrl({ NODE_ENV: "production", DATABASE_URL: PRODUCTION.DATABASE_URL })).toBe(
      PRODUCTION.DATABASE_URL,
    );
    expect(() => getDatabaseUrl({ NODE_ENV: "production" })).toThrow(/DATABASE_URL/);
  });

  // Catches: an absolute Windows path (not a valid URL) breaking pglite:// on Windows.
  it.each(["pglite://C:\\work\\db", "pglite:///home/me/db", "pglite://memory"])(
    "accepts %s",
    (url) => {
      expect(getDatabaseUrl({ DATABASE_URL: url })).toBe(url);
    },
  );

  // Catches: a typo surfacing later as a confusing connection error.
  it("rejects a value that is neither a URL nor pglite://", () => {
    expect(() => getDatabaseUrl({ DATABASE_URL: "not a url" })).toThrow(/DATABASE_URL/);
  });
});

describe("isLocalUrl", () => {
  // Catches: db:reset wiping a remote database, or refusing the local ones it is meant for.
  it.each([
    ["postgresql://u:p@localhost:5432/db", true],
    ["postgresql://u:p@127.0.0.1:5433/db", true],
    ["postgresql://u:p@[::1]:5432/db", true],
    ["pglite://./.data/dev", true],
    ["postgresql://u:p@db.example.com:5432/db", false],
    ["postgresql://u:p@localhost.example.com/db", false],
  ])("%s -> %s", (url, local) => {
    expect(isLocalUrl(url)).toBe(local);
  });
});
