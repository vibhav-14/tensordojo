// Test helpers: an app wired like index.ts (real better-auth over a PGlite database) and a
// small client that talks to it the way the web app does.
import { createApp } from "../app.js";
import type { Db } from "../db/index.js";
import { parseEnv, type Env } from "../env.js";
import { createAuth } from "./auth.js";

export const TEST_ENV = parseEnv({});
export const TEST_PASSWORD = "correct horse battery";

export function createAuthApp(db: Db, env: Env = TEST_ENV) {
  const auth = createAuth({ db, env });
  return createApp({ webOrigin: env.WEB_ORIGIN, exposeErrorDetails: true }, { db, auth });
}

type App = ReturnType<typeof createAuthApp>;

/** The Cookie header a browser would send back after this response. */
export function cookieFrom(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

// better-auth rate-limits sign-in and sign-up per client IP (3 per 10 s) in a store shared by
// the whole process; each request gets its own address so tests do not trip the limiter.
let ipCounter = 0;
export function nextIp(): string {
  ipCounter += 1;
  return `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter % 250) + 1}`;
}

let emailCounter = 0;
export function uniqueEmail(): string {
  emailCounter += 1;
  return `learner${emailCounter}@example.com`;
}

export interface PostOptions {
  cookie?: string;
  origin?: string;
  /** The client address to send; null sends none. Defaults to a fresh one. */
  ip?: string | null;
  headers?: Record<string, string>;
}

export interface ClientOptions {
  webOrigin?: string;
  /** The header carrying the client address (TRUSTED_IP_HEADER in the app's env). */
  ipHeader?: string;
}

export function authClient(
  app: App,
  { webOrigin = TEST_ENV.WEB_ORIGIN, ipHeader = "x-forwarded-for" }: ClientOptions = {},
) {
  function post(path: string, body: unknown, options: PostOptions = {}) {
    const { cookie, origin, ip = nextIp(), headers } = options;
    return app.request(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: origin ?? webOrigin,
        ...(ip === null ? {} : { [ipHeader]: ip }),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  }

  function get(path: string, cookie?: string) {
    return app.request(path, { headers: cookie ? { cookie } : {} });
  }

  function send(method: "PATCH" | "PUT", path: string, body: unknown, cookie?: string) {
    return app.request(path, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    });
  }
  const patch = (path: string, body: unknown, cookie?: string) => send("PATCH", path, body, cookie);
  const put = (path: string, body: unknown, cookie?: string) => send("PUT", path, body, cookie);

  async function signUp(email = uniqueEmail(), extra: Record<string, unknown> = {}) {
    const res = await post("/api/auth/sign-up/email", {
      email,
      password: TEST_PASSWORD,
      name: "Ada Learner",
      ...extra,
    });
    return { res, email, cookie: cookieFrom(res) };
  }

  return { post, get, patch, put, signUp };
}
