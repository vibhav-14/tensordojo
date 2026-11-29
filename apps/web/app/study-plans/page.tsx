import type { Metadata } from "next";
import { headers } from "next/headers";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { PlanList } from "@/components/study-plans/plan-list";
import { studyPlansQuery } from "@/components/study-plans/queries";

export const metadata: Metadata = {
  title: "Study plans",
  description: "Guided paths through the TensorDojo problems, from NumPy basics to network parts.",
};

/**
 * Renders the plans on the server with the visitor's cookie forwarded, so progress is right
 * on first paint, then hands the data to TanStack Query. A failed prefetch is not fatal: the
 * client fetches again and shows its own error state with a retry.
 */
export default async function StudyPlansPage() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  // The list's cache key holds the viewer id, so the session has to be known first.
  const viewer = await queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => null);
  await queryClient.prefetchQuery(studyPlansQuery(viewer?.id ?? null, cookie));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Study plans</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          A plan is a short, ordered route through the problem set. Each one builds a skill step by
          step, so you always know which problem to open next.
        </p>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <PlanList serverViewerId={viewer?.id ?? null} />
      </HydrationBoundary>
    </div>
  );
}
