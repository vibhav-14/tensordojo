// Session pieces safe to import from server components as well as client code (lib/session.ts
// is "use client"). A server component prefetching the session uses the same key and fetcher,
// passing the visitor's cookie, so the client cache picks the result up.
import { apiFetch } from "./api";

/** The signed-in user as the API sends it (SessionUser in apps/api/src/env.ts). */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  username: string | null;
  plan: "free" | "pro";
}

export const SESSION_QUERY_KEY = ["me"] as const;

export interface FetchSessionOptions {
  signal?: AbortSignal;
  /** The visitor's Cookie header, when called on the server; browsers send it on their own. */
  cookie?: string;
}

/** The signed-in user, or null for a visitor. */
export function fetchSessionUser({ signal, cookie }: FetchSessionOptions = {}) {
  // /api/session answers 200 with null for visitors; /api/me would 401 and log a failed
  // request in the browser console on every page.
  return apiFetch<SessionUser | null>("/api/session", {
    signal,
    cache: "no-store",
    headers: cookie ? { cookie } : undefined,
  });
}
