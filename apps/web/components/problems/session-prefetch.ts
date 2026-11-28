import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { SessionUser } from "@/lib/session";

/**
 * The session query as a server component prefetches it, with the visitor's cookie forwarded,
 * so useSession() (lib/session.ts) starts with the right user. lib/session.ts is a client
 * module, so a server component cannot import its SESSION_QUERY_KEY value; the key is
 * repeated here and a unit test keeps the two equal.
 */
export function sessionPrefetchQuery(cookie?: string) {
  return queryOptions({
    queryKey: ["me"] as const,
    queryFn: ({ signal }) =>
      apiFetch<SessionUser | null>("/api/session", {
        signal,
        cache: "no-store",
        headers: cookie ? { cookie } : undefined,
      }),
  });
}
