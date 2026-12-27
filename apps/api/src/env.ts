import { isIP } from "node:net";
import { z } from "zod";
import type { Db } from "./db/index.js";

const DEV_DATABASE_URL = "postgresql://tensordojo:tensordojo@localhost:5432/tensordojo";

const DEV_SECRETS = {
  // Must equal DEV_DEFAULT_SECRET in apps/judge so the two talk to each other locally.
  JUDGE_SECRET: "dev-only-judge-secret",
  BETTER_AUTH_SECRET: "dev-only-better-auth-secret",
} as const;

const DEV_JUDGE_URL = "http://127.0.0.1:4100";
const MIN_SECRET_LENGTH = 32;
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

// An empty value in a .env file means "not set", not "set to the empty string".
const unsetIfEmpty = (v: unknown) => (v === "" ? undefined : v);
const optionalString = z.preprocess(unsetIfEmpty, z.string().optional());
const optionalUrl = z.preprocess(unsetIfEmpty, z.url().optional());
// pglite://<dir> holds a filesystem path, which on Windows is not a valid URL.
const optionalDatabaseUrl = z.preprocess(
  unsetIfEmpty,
  z
    .string()
    .refine((v) => v.startsWith("pglite://") || URL.canParse(v), "must be a URL or pglite://<dir>")
    .optional(),
);
const commaList = (v: string) =>
  v
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
const HTTP_HEADER_NAME = /^[!#$%&'*+.^_`|~0-9a-z-]+$/;
const MAX_IPV4_PREFIX = 32;
const MAX_IPV6_PREFIX = 128;

/** An IPv4 or IPv6 address, optionally with a /prefix (CIDR range). */
function isIpOrCidr(value: string): boolean {
  const [address = "", prefix, ...rest] = value.split("/");
  const family = isIP(address);
  if (family === 0 || rest.length > 0) return false;
  if (prefix === undefined) return true;
  const maxPrefix = family === 4 ? MAX_IPV4_PREFIX : MAX_IPV6_PREFIX;
  return /^\d+$/.test(prefix) && Number(prefix) <= maxPrefix;
}

const headerList = z.preprocess(
  unsetIfEmpty,
  z
    .string()
    .transform((v) => commaList(v).map((name) => name.toLowerCase()))
    .refine((names) => names.length > 0 && names.every((n) => HTTP_HEADER_NAME.test(n)), {
      message: "must be a comma-separated list of HTTP header names",
    })
    .optional(),
);
const proxyList = z.preprocess(
  unsetIfEmpty,
  z
    .string()
    .transform(commaList)
    .refine((items) => items.length > 0 && items.every(isIpOrCidr), {
      message: "must be a comma-separated list of IP addresses or CIDR ranges",
    })
    .optional(),
);
const nodeEnv = z.enum(["development", "test", "production"]).default("development");

const envSchema = z.object({
  NODE_ENV: nodeEnv,
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: optionalDatabaseUrl,
  // Connections this copy of the API may hold; the database's limit is shared by all copies.
  DATABASE_POOL_MAX: z.preprocess(
    unsetIfEmpty,
    z.coerce.number().int().min(1).max(100).default(10),
  ),
  // Set where a proxy stands in front: only requests carrying it (ORIGIN_SECRET_HEADER) are
  // answered, so nobody can go around the proxy and its limits. Trimmed, because a header
  // cannot carry the line break a secret pasted from a file often ends with.
  ORIGIN_SECRET: z.preprocess(unsetIfEmpty, z.string().trim().min(MIN_SECRET_LENGTH).optional()),
  WEB_ORIGIN: z
    .url()
    .default("http://localhost:3000")
    .transform((url) => new URL(url).origin),
  // Unset in production means no judge: practice works, whatever needs the judge answers 503.
  JUDGE_URL: optionalUrl,
  JUDGE_SECRET: optionalString,
  BETTER_AUTH_SECRET: optionalString,
  BETTER_AUTH_URL: z.url().default("http://localhost:4000"),
  REDIS_URL: optionalUrl,
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  ALLOW_DEV_DEFAULTS: optionalString,
  // Where the auth rate limiter finds the client IP (better-auth advanced.ipAddress): a header
  // the proxy in front of the API sets and clients cannot (e.g. x-real-ip, cf-connecting-ip),
  // and/or the proxies whose hops to strip from x-forwarded-for. createAuth refuses to start
  // in production with neither, unless RATE_LIMIT_SHARED_BUCKET_OK=1.
  TRUSTED_IP_HEADER: headerList,
  TRUSTED_PROXIES: proxyList,
  RATE_LIMIT_SHARED_BUCKET_OK: optionalString,
});

/** The header in which the edge Worker (apps/edge) sends the visitor's address. */
const EDGE_IP_HEADER = "x-client-ip";

type Secret = keyof typeof DEV_SECRETS;

export type Env = Omit<z.infer<typeof envSchema>, Secret | "DATABASE_URL" | "ALLOW_DEV_DEFAULTS"> &
  Record<Secret | "DATABASE_URL", string>;

export class EnvError extends Error {
  override name = "EnvError";
}

type Source = Record<string, string | undefined>;

/** True for a URL on this machine: localhost, 127.0.0.1, ::1, or an embedded pglite:// database. */
export function isLocalUrl(url: string): boolean {
  if (url.startsWith("pglite://")) return true;
  return LOCAL_HOSTNAMES.has(new URL(url).hostname);
}

/**
 * The database URL, needing nothing else from the environment, so migrate and seed run in
 * production without app secrets. Outside production it defaults to the local compose
 * database; in production it is required and may not be pglite://.
 */
export function getDatabaseUrl(source: Source = process.env): string {
  const parsed = z
    .object({ NODE_ENV: nodeEnv, DATABASE_URL: optionalDatabaseUrl })
    .safeParse(source);
  if (!parsed.success)
    throw new EnvError(`Invalid environment: DATABASE_URL: ${parsed.error.message}`);
  const { NODE_ENV, DATABASE_URL } = parsed.data;
  if (NODE_ENV !== "production") return DATABASE_URL ?? DEV_DATABASE_URL;
  if (DATABASE_URL === undefined) {
    throw new EnvError("Missing required environment variable in production: DATABASE_URL");
  }
  if (DATABASE_URL.startsWith("pglite:")) {
    throw new EnvError("DATABASE_URL: pglite:// is for local development only");
  }
  return DATABASE_URL;
}

function checkProductionSecrets(parsed: z.infer<typeof envSchema>): void {
  const problems = (Object.keys(DEV_SECRETS) as Secret[]).flatMap((key) => {
    const value = parsed[key];
    if (key === "JUDGE_SECRET" && parsed.JUDGE_URL === undefined) return [];
    if (value === undefined) return [`${key} is missing`];
    if (value === DEV_SECRETS[key]) return [`${key} is the development default`];
    if (value.length < MIN_SECRET_LENGTH) {
      return [`${key} must be at least ${MIN_SECRET_LENGTH} characters`];
    }
    return [];
  });
  // Whoever found the API's own address could otherwise name a new visitor on every request.
  if (parsed.TRUSTED_IP_HEADER?.includes(EDGE_IP_HEADER) && parsed.ORIGIN_SECRET === undefined) {
    problems.push(`ORIGIN_SECRET is missing, and without it ${EDGE_IP_HEADER} cannot be trusted`);
  }
  if (problems.length > 0) {
    throw new EnvError(`Invalid production environment: ${problems.join("; ")}`);
  }
}

// The dev secrets are published in this repo, so they are only safe while nothing but this
// machine can reach the app.
function checkDevSecretsStayLocal(parsed: z.infer<typeof envSchema>): void {
  const defaulted = (Object.keys(DEV_SECRETS) as Secret[]).filter((k) => parsed[k] === undefined);
  if (defaulted.length === 0 || parsed.ALLOW_DEV_DEFAULTS === "1") return;
  const remote = (["WEB_ORIGIN", "BETTER_AUTH_URL"] as const).filter((k) => !isLocalUrl(parsed[k]));
  if (remote.length > 0) {
    throw new EnvError(
      `${defaulted.join(", ")} use development defaults but ${remote.join(", ")} is not local; ` +
        "set real secrets, or ALLOW_DEV_DEFAULTS=1 to override",
    );
  }
}

/**
 * Validates an environment object. Outside production, missing secrets and the database URL
 * fall back to local-development values (only while the app's URLs are local); in production
 * each one must be set, so a deploy never runs with a published default secret.
 */
export function parseEnv(source: Source): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new EnvError(`Invalid environment: ${fields.join("; ")}`);
  }
  const parsed = result.data;
  if (parsed.NODE_ENV === "production") checkProductionSecrets(parsed);
  else checkDevSecretsStayLocal(parsed);
  return {
    ...parsed,
    DATABASE_URL: getDatabaseUrl(source),
    JUDGE_URL: parsed.JUDGE_URL ?? (parsed.NODE_ENV === "production" ? undefined : DEV_JUDGE_URL),
    JUDGE_SECRET: parsed.JUDGE_SECRET ?? DEV_SECRETS.JUDGE_SECRET,
    BETTER_AUTH_SECRET: parsed.BETTER_AUTH_SECRET ?? DEV_SECRETS.BETTER_AUTH_SECRET,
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

/** The server's notion of now; tests inject a fixed or stepping one. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

/** Hono context variables set by middleware for every request. */
export type AppEnv = {
  Variables: {
    user: SessionUser | null;
    db: Db;
    clock: Clock;
  };
};
