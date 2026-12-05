import type { Metadata } from "next";
import { headers } from "next/headers";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { topicMapQuery } from "@/components/topic-map/queries";
import { TopicMap } from "@/components/topic-map/topic-map";

export const metadata: Metadata = {
  title: "Topic map",
  description: "How the TensorDojo lessons build on each other, across every course.",
};

/**
 * Renders the map on the server with the visitor's cookie forwarded, so completed lessons
 * are marked on first paint, then hands the data to TanStack Query. A failed prefetch is not
 * fatal: the client fetches again and shows its own error state with a retry.
 */
export default async function TopicMapPage() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  // undefined: the session lookup failed, so who this is is unknown.
  const viewer = await queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => undefined);
  // An unknown viewer's copy is cached under the visitor key, so it is fetched as a visitor.
  await queryClient.prefetchQuery(
    topicMapQuery(viewer?.id ?? null, viewer === undefined ? undefined : cookie),
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Topic map</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          Every lesson and what it builds on. Arrows run from a prerequisite to the lesson that
          needs it; pick a lesson to light up the path into it and everything it unlocks.
        </p>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <TopicMap serverViewerId={viewer?.id ?? null} />
      </HydrationBoundary>
    </div>
  );
}
