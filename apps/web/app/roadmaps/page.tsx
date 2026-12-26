import type { Metadata } from "next";
import { headers } from "next/headers";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { roadmapsQuery } from "@/components/roadmaps/queries";
import { RoadmapList } from "@/components/roadmaps/roadmap-list";

export const metadata: Metadata = {
  title: "Roadmaps",
  description: "Ordered paths through the TensorDojo lessons, milestone by milestone.",
};

/**
 * Renders the roadmaps on the server with the visitor's cookie forwarded, so progress is right
 * on first paint, then hands the data to TanStack Query. A failed prefetch is not fatal: the
 * client fetches again and shows its own error state with a retry.
 */
export default async function RoadmapsPage() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  // The list's cache key holds the viewer id, so the session has to be known first.
  // undefined: the session lookup failed, so who this is is unknown.
  const viewer = await queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => undefined);
  // An unknown viewer's copy is cached under the visitor key, so it is fetched as a visitor.
  await queryClient.prefetchQuery(
    roadmapsQuery(viewer?.id ?? null, viewer === undefined ? undefined : cookie),
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Roadmaps</h1>
        <p className="max-w-[60ch] text-lg text-pretty text-fg-muted">
          A roadmap strings lessons from several courses into one route, in milestones. Follow one
          from the first step and each lesson builds on the ones before it.
        </p>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <RoadmapList serverViewerId={viewer?.id ?? null} />
      </HydrationBoundary>
    </div>
  );
}
