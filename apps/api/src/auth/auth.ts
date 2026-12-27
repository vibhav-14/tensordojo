import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { account, rateLimit, session, user, verification, type Db } from "../db/index.js";
import { EnvError, type Env } from "../env.js";

export const AUTH_BASE_PATH = "/api/auth";
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_NAME_LENGTH = 80;
// RFC 5321's limit on a forward path.
const MAX_EMAIL_LENGTH = 254;

// better-auth endpoints Phase A does not offer: profile and credential changes, linking, and
// email flows that need outbound mail. Each one comes back when a slice reviews and uses it.
const DISABLED_PATHS = [
  "/update-user",
  "/get-access-token",
  "/refresh-token",
  "/account-info",
  "/link-social",
  "/unlink-account",
  "/set-password",
  "/send-verification-email",
  "/verify-email",
  "/request-password-reset",
];

export type AuthEnv = Pick<
  Env,
  | "NODE_ENV"
  | "BETTER_AUTH_SECRET"
  | "BETTER_AUTH_URL"
  | "WEB_ORIGIN"
  | "GOOGLE_CLIENT_ID"
  | "GOOGLE_CLIENT_SECRET"
  | "TRUSTED_IP_HEADER"
  | "TRUSTED_PROXIES"
  | "RATE_LIMIT_SHARED_BUCKET_OK"
>;

function googleProvider(env: AuthEnv) {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = env;
  return clientId && clientSecret ? { google: { clientId, clientSecret } } : {};
}

/**
 * Where the rate limiter reads the client IP. In production, without a trusted header or
 * proxy list better-auth cannot tell clients apart and puts them all in one bucket, so a few
 * failed sign-ins from anyone would lock everyone out; refuse to start unless that is accepted.
 */
function clientIpConfig(env: AuthEnv) {
  const { TRUSTED_IP_HEADER, TRUSTED_PROXIES, RATE_LIMIT_SHARED_BUCKET_OK } = env;
  const configured = TRUSTED_IP_HEADER !== undefined || TRUSTED_PROXIES !== undefined;
  if (env.NODE_ENV === "production" && !configured && RATE_LIMIT_SHARED_BUCKET_OK !== "1") {
    throw new EnvError(
      "Invalid production environment: set TRUSTED_IP_HEADER (the header your proxy sets to " +
        "the client IP) or TRUSTED_PROXIES so sign-in rate limits apply per client; " +
        "RATE_LIMIT_SHARED_BUCKET_OK=1 starts anyway with one bucket for all clients (unsafe)",
    );
  }
  return { ipAddressHeaders: TRUSTED_IP_HEADER, trustedProxies: TRUSTED_PROXIES };
}

/** Caps what a new user row may hold, whichever sign-in method creates it. */
function checkUserLimits(user: { name: string; email: string }): void {
  if (user.name.length > MAX_NAME_LENGTH) {
    throw new APIError("BAD_REQUEST", {
      message: `Name must be ${MAX_NAME_LENGTH} characters or fewer`,
    });
  }
  if (user.email.length > MAX_EMAIL_LENGTH) {
    throw new APIError("BAD_REQUEST", {
      message: `Email must be ${MAX_EMAIL_LENGTH} characters or fewer`,
    });
  }
}

/** The better-auth instance behind /api/auth/*: email and password, plus Google when configured. */
export function createAuth({ db, env }: { db: Db; env: AuthEnv }) {
  const production = env.NODE_ENV === "production";
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification, rateLimit },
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
      // Accepted trade-off: sign-up answers "already exists" for a registered email, so the
      // endpoint reveals which addresses have accounts (rate limiting slows harvesting). Hiding
      // it needs verification mail to tell the real owner instead; sign-in stays generic.
    },
    socialProviders: googleProvider(env),
    account: {
      accountLinking: {
        // Never attach a Google identity to a local account whose email nobody has proven.
        // TODO(phase B): until email verification ships, anyone can sign up unverified with
        // someone else's address and squat it; the owner then cannot sign up or link Google.
        requireLocalEmailVerified: true,
      },
    },
    disabledPaths: DISABLED_PATHS,
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            checkUserLimits(user);
            return { data: user };
          },
        },
      },
    },
    user: {
      additionalFields: {
        // input: false keeps sign-up and update-user bodies from setting these.
        username: { type: "string", required: false, input: false },
        plan: { type: ["free", "pro"], required: false, defaultValue: "free", input: false },
      },
    },
    // In the database, because several copies of the API may run and each may restart any time.
    rateLimit: { enabled: true, storage: "database" },
    advanced: {
      ipAddress: clientIpConfig(env),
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
