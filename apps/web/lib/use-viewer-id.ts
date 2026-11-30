import { useSession } from "@/lib/session";

/**
 * The viewer id to key per-viewer queries by, given the id the server page rendered (and
 * prefetched) for.
 *
 * The server's id is used until the browser's own session query has answered: the site
 * header starts that query while the shell hydrates, before the page's HydrationBoundary can
 * fill it, so reading it then would render a signed-out page over the server's HTML (a
 * hydration mismatch). It is also kept when that query fails, because a failed lookup says
 * nothing about who this is, and the server's answer is the best one we have.
 */
export function useViewerId(serverViewerId: string | null): string | null {
  const { user, isLoading, isError } = useSession();
  return isLoading || isError ? serverViewerId : (user?.id ?? null);
}
