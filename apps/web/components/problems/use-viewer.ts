// Stand-in for the auth slice's useSession() (apps/web/lib/session.ts), which replaces this
// file at merge. It shares the ["me"] query key, so both read the same cache entry.
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api";

/** The signed-in user as GET /api/me returns it (SessionUser in apps/api/src/env.ts). */
export interface Viewer {
  id: string;
  email: string;
  name: string;
  username: string | null;
  plan: "free" | "pro";
}

/** Signed out. NOT_FOUND covers the time before the auth slice mounts /api/me. */
function isAnonymous(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 401 || error.code === "AUTH_REQUIRED" || error.code === "NOT_FOUND")
  );
}

/** `cookie` forwards the visitor's session when a server component prefetches this. */
export function viewerQuery(cookie?: string) {
  return queryOptions({
    queryKey: ["me"],
    queryFn: async ({ signal }): Promise<Viewer | null> => {
      try {
        return await apiFetch<Viewer>("/api/me", {
          signal,
          cache: "no-store",
          headers: cookie ? { cookie } : undefined,
        });
      } catch (error) {
        if (isAnonymous(error)) return null;
        throw error;
      }
    },
  });
}

export function useViewer(): { user: Viewer | null; isLoading: boolean } {
  const { data, isLoading } = useQuery(viewerQuery());
  return { user: data ?? null, isLoading };
}
