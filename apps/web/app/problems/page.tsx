import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { Catalogue } from "@/components/problems/catalogue";
import { CatalogueIntro } from "@/components/problems/catalogue-intro";
import { parseFilters, toSearchParams } from "@/components/problems/filters";
import { companiesQuery, problemListQuery, tagsQuery } from "@/components/problems/queries";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { TopicTowersSection } from "@/components/problems/topic-towers-section";
import { TOWERS_HEIGHT } from "@/components/problems/towers-height";

export const metadata: Metadata = {
  title: "Problems",
  description: "Browse machine-learning practice problems by difficulty, topic and company.",
};

/**
 * Renders the first page on the server with the visitor's cookie forwarded, so solved marks
 * and the status filter are right on first paint, then hands the data to TanStack Query for
 * client-side filtering. A failed prefetch is not fatal: the client fetches again and shows
 * its own error state with a retry.
 */
export default async function ProblemsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseFilters(toSearchParams(await searchParams));
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  // The list's cache key holds the viewer id, so the session has to be known first.
  const [viewer] = await Promise.all([
    queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => undefined),
    queryClient.prefetchQuery(tagsQuery()),
    queryClient.prefetchQuery(companiesQuery()),
  ]);
  // undefined: the session lookup failed, so who this is is unknown.
  const viewerId = viewer === undefined ? undefined : (viewer?.id ?? null);
  await queryClient.prefetchQuery(problemListQuery(filters, viewerId, cookie));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <CatalogueIntro />
      <Suspense fallback={<div className={TOWERS_HEIGHT} />}>
        <TopicTowersSection viewerId={viewerId} cookie={cookie} />
      </Suspense>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Catalogue serverViewerId={viewerId} />
      </HydrationBoundary>
    </div>
  );
}
