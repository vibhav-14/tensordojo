import { z } from "zod";
import type { Db } from "./db/index.js";

const DEV_DEFAULTS = {
  DATABASE_URL: "postgresql://tensordojo:tensordojo@localhost:5432/tensordojo",
  JUDGE_SECRET: "dev-judge-secret-not-for-production",
  BETTER_AUTH_SECRET: "dev-better-auth-secret-not-for-production",
} as const;

// An empty value in a .env file means "not set", not "set to the empty string".
const optionalString = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());
const optionalUrl = z.preprocess((v) => (v === "" ? undefined : v), z.url().optional());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: optionalUrl,
  WEB_ORIGIN: z.url().default("http://localhost:3000"),
  JUDGE_URL: z.url().default("http://127.0.0.1:4100"),
  JUDGE_SECRET: optionalString,
  BETTER_AUTH_SECRET: optionalString,
  BETTER_AUTH_URL: z.url().default("http://localhost:4000"),
  REDIS_URL: optionalUrl,
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
});

type RequiredInProduction = keyof typeof DEV_DEFAULTS;

export type Env = Omit<z.infer<typeof envSchema>, RequiredInProduction> &
  Record<RequiredInProduction, string>;

export class EnvError extends Error {
  override name = "EnvError";
}

/**
 * Validates an environment object. Outside production, missing secrets and the
 * database URL fall back to local-development values; in production each one
 * must be set, so a deploy never runs with a published default secret.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new EnvError(`Invalid environment: ${fields.join("; ")}`);
  }
  const parsed = result.data;
  const isProduction = parsed.NODE_ENV === "production";
  const missing = (Object.keys(DEV_DEFAULTS) as RequiredInProduction[]).filter(
    (key) => parsed[key] === undefined,
  );
  if (isProduction && missing.length > 0) {
    throw new EnvError(
      `Missing required environment variables in production: ${missing.join(", ")}`,
    );
  }
  if (isProduction && parsed.DATABASE_URL?.startsWith("pglite:")) {
    throw new EnvError("DATABASE_URL: pglite:// is for local development only");
  }
  return {
    ...parsed,
    DATABASE_URL: parsed.DATABASE_URL ?? DEV_DEFAULTS.DATABASE_URL,
    JUDGE_SECRET: parsed.JUDGE_SECRET ?? DEV_DEFAULTS.JUDGE_SECRET,
    BETTER_AUTH_SECRET: parsed.BETTER_AUTH_SECRET ?? DEV_DEFAULTS.BETTER_AUTH_SECRET,
  };
}

let cached: Env | undefined;

/** The validated process environment, parsed on first use so importing a module needs no env. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  username: string | null;
  plan: "free" | "pro";
};

/** Hono context variables set by middleware for every request. */
export type AppEnv = {
  Variables: {
    user: SessionUser | null;
    db: Db;
  };
};
