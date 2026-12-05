import type { Metadata } from "next";
import { headers } from "next/headers";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { CourseIndex } from "@/components/learn/course-index";
import { courseQuery, coursesQuery, prefetchViewerId } from "@/components/learn/queries";

export const metadata: Metadata = {
  title: "Learn",
  description:
    "Free courses on the mathematics, models and production systems behind machine learning, each lesson linked to problems you can solve.",
};

/**
 * Renders the courses on the server with the visitor's cookie forwarded, so progress and the
 * Continue links are right on first paint, then hands the data to TanStack Query. A failed
 * prefetch is not fatal: the client fetches again and shows its own error state.
 */
export default async function LearnPage() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  // Every cache key holds the viewer id, so the session has to be known first; without it
  // nothing is prefetched and the client loads the courses itself.
  const viewerId = await prefetchViewerId(queryClient, cookie);
  if (viewerId !== undefined) {
    const courses = await queryClient.fetchQuery(coursesQuery(viewerId, cookie)).catch(() => []);
    await Promise.all(
      courses.map((c) => queryClient.prefetchQuery(courseQuery(c.slug, viewerId, cookie))),
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-3">
        <p className="font-mono text-xs tracking-wider text-fg-subtle uppercase">Study</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Learn the ideas, then code them
        </h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          Short lessons with worked maths, interactive labs and quick self-checks. Every lesson
          points at the practice problems that use it, so reading and solving stay one loop. Free,
          like everything here.
        </p>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <CourseIndex serverViewerId={viewerId ?? null} />
      </HydrationBoundary>
    </div>
  );
}
