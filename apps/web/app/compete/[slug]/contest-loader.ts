import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { QueryClient } from "@tanstack/react-query";
import { contestQuery, fetchContest } from "@/components/contests/queries";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { ApiError } from "@/lib/api";

/**
 * One contest fetch per request, shared by generateMetadata and the page, with the visitor's
 * cookie forwarded so the registration is theirs. A missing contest renders the segment's
 * not-found page; any other failure reaches the error boundary.
 */
export const loadContest = cache(async (slug: string) => {
  const cookie = (await headers()).get("cookie") ?? undefined;
  try {
    return await fetchContest(slug, { cookie });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

/** A query client holding the contest under the viewer's key, and that viewer's id. */
export async function prefetchContest(slug: string) {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  const [contest, viewer] = await Promise.all([
    loadContest(slug),
    queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => null),
  ]);
  const viewerId = viewer?.id ?? null;
  queryClient.setQueryData(contestQuery(slug, viewerId).queryKey, contest);
  return { queryClient, contest, viewerId };
}
