import { useSession } from "@/lib/session";

/**
 * The viewer id to key per-viewer queries by. Until the browser's own session query answers,
 * this is the id the server page rendered with: the site header starts that query while the
 * shell hydrates, before the page's HydrationBoundary can fill it, so reading it then would
 * render a signed-out page over the server's HTML (a hydration mismatch).
 */
export function useViewerId(serverViewerId: string | null): string | null {
  const { user, isLoading } = useSession();
  return isLoading ? serverViewerId : (user?.id ?? null);
}
