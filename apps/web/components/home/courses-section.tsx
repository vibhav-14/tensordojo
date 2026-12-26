import { headers } from "next/headers";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { coursesQuery, prefetchViewerId } from "@/components/learn/queries";
import { HomeCourses } from "./courses";

/** The courses with the visitor's own progress. Render it inside <Suspense>. */
export async function CoursesSection() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  const viewerId = await prefetchViewerId(queryClient, cookie);
  if (viewerId !== undefined) await queryClient.prefetchQuery(coursesQuery(viewerId, cookie));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <HomeCourses serverViewerId={viewerId ?? null} />
    </HydrationBoundary>
  );
}
