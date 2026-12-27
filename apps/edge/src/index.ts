// The only way in to the API: a Cloudflare Worker on the site's own address, so sign-in cookies are
// first-party (docs/architecture.md). Cloudflare serves the site's files without running it
// (wrangler.jsonc sends only /api/* here). It refuses what is clearly too much before that costs
// anything, and marks what it passes on, so the API can tell it from requests that went around it.
//
// It must stay small: a free Worker has 10 ms of CPU per request. Waiting for the API is not counted.
import { fail } from "@tensordojo/shared";

export interface Env {
  /** Where the API runs, e.g. https://api-abc.a.run.app. */
  API_ORIGIN: string;
  /** The API's ORIGIN_SECRET. */
  ORIGIN_SECRET: string;
  /** Cloudflare's rate limit binding; it counts per location, so it is a rough limit. */
  RATE_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

/** Above every limit the API sets on a body itself. */
export const MAX_BODY_BYTES = 2 * 1024 * 1024;
/** Above the slowest contest submission: two judge calls of a C++ program with many cases. */
const API_TIMEOUT_MS = 150_000;
const RETRY_AFTER_SECONDS = "30";

/** Headers only this Worker may set; what a visitor sends in them is dropped. */
const OWN_HEADERS = { secret: "x-origin-secret", ip: "x-client-ip" };
const DROPPED_HEADERS = ["host", "forwarded", "x-forwarded-for", "x-forwarded-host", "x-real-ip"];

function tryLater(message: string, code: "RATE_LIMITED" | "UNAVAILABLE", status: 429 | 503) {
  const res = fail(message, code, status);
  res.headers.set("Retry-After", RETRY_AFTER_SECONDS);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

/**
 * What a visitor is counted by: the address, or for IPv6 its /64 network, since one home has a
 * whole network of addresses to choose from.
 */
export function visitorKey(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head = [], tail = []] = ip.split("::").map((part) => part.split(":").filter(Boolean));
  const zeros = Array<string>(Math.max(0, 8 - head.length - tail.length)).fill("0");
  return [...head, ...zeros, ...tail].slice(0, 4).join(":") + "::/64";
}

export async function handle(request: Request, env: Env, send = fetch): Promise<Response> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) return fail("Not found", "NOT_FOUND", 404);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return fail("Request body is too large", "VALIDATION", 413);
  }

  // Always set by Cloudflare, which replaces any value a visitor sent.
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!(await env.RATE_LIMIT.limit({ key: visitorKey(ip) })).success) {
    return tryLater("Too many requests. Try again shortly.", "RATE_LIMITED", 429);
  }

  const headers = new Headers(request.headers);
  for (const name of DROPPED_HEADERS) headers.delete(name);
  // fetch refuses a body on these, even an empty one.
  const bodyless = request.method === "GET" || request.method === "HEAD";
  if (bodyless) headers.delete("content-length");
  headers.set(OWN_HEADERS.secret, env.ORIGIN_SECRET);
  headers.set(OWN_HEADERS.ip, ip);
  try {
    const res = await send(new URL(url.pathname + url.search, env.API_ORIGIN), {
      method: request.method,
      headers,
      body: bodyless ? undefined : request.body,
      // A redirect is for the browser to follow.
      redirect: "manual",
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    // The host's own page for "every copy is busy" or "no copy could be started", which is not
    // JSON as the site expects.
    const failed = res.status === 429 || res.status >= 500;
    if (!failed || res.headers.get("content-type")?.includes("json")) return res;
    await res.body?.cancel();
    console.error("the API's host answered", res.status);
  } catch (error) {
    console.error("the API did not answer", error);
  }
  return tryLater("The server is not answering. Try again shortly.", "UNAVAILABLE", 503);
}

export default { fetch: (request: Request, env: Env) => handle(request, env) };
