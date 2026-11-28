import { queryOptions } from "@tanstack/react-query";
import { fetchSessionUser, SESSION_QUERY_KEY } from "@/lib/session-shared";

/**
 * The session query as a server component prefetches it, with the visitor's cookie forwarded,
 * so useSession() (lib/session.ts) starts with the right user. Key and fetcher come from the
 * server-safe lib/session-shared.ts, so the two can never drift apart.
 */
export function sessionPrefetchQuery(cookie?: string) {
  return queryOptions({
    queryKey: SESSION_QUERY_KEY,
    queryFn: ({ signal }) => fetchSessionUser({ signal, cookie }),
  });
}
