import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { account, session, user, verification, type Db } from "../db/index.js";
import type { Env } from "../env.js";

export const AUTH_BASE_PATH = "/api/auth";
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export type AuthEnv = Pick<
  Env,
  | "NODE_ENV"
  | "BETTER_AUTH_SECRET"
  | "BETTER_AUTH_URL"
  | "WEB_ORIGIN"
  | "GOOGLE_CLIENT_ID"
  | "GOOGLE_CLIENT_SECRET"
>;

function googleProvider(env: AuthEnv) {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = env;
  return clientId && clientSecret ? { google: { clientId, clientSecret } } : {};
}

/** The better-auth instance behind /api/auth/*: email and password, plus Google when configured. */
export function createAuth({ db, env }: { db: Db; env: AuthEnv }) {
  const production = env.NODE_ENV === "production";
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    basePath: AUTH_BASE_PATH,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: [env.WEB_ORIGIN],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
      // TODO(phase B): send a verification email and set requireEmailVerification once
      // outbound mail exists. Until then any address can sign up unverified.
      requireEmailVerification: false,
    },
    socialProviders: googleProvider(env),
    user: {
      additionalFields: {
        // input: false keeps sign-up and update-user bodies from setting these.
        username: { type: "string", required: false, input: false },
        plan: { type: ["free", "pro"], required: false, defaultValue: "free", input: false },
      },
    },
    // Memory storage is per process: enough for one API instance in Phase A.
    rateLimit: { enabled: true, storage: "memory" },
    advanced: {
      cookiePrefix: "tensordojo",
      useSecureCookies: production,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: production },
      // better-auth skips its origin and CSRF checks under NODE_ENV=test by default; keep
      // them on so tests exercise what production runs.
      disableOriginCheck: false,
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** Whether Google sign-in is configured on this instance. */
export function isGoogleEnabled(auth: Auth): boolean {
  return auth.options.socialProviders.google !== undefined;
}
