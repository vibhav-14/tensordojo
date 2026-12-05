import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { CourseDetail } from "@/components/learn/course-detail";
import { courseQuery, fetchCourse, plainSummary } from "@/components/learn/queries";
import { ApiError } from "@/lib/api";

/**
 * One fetch per request, shared by generateMetadata and the page, with the visitor's cookie
 * forwarded so the progress is theirs. A missing course renders this segment's not-found
 * page; any other failure reaches the error boundary.
 */
const loadCourse = cache(async (slug: string) => {
  const cookie = (await headers()).get("cookie") ?? undefined;
  try {
    return await fetchCourse(slug, { cookie });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({
  params,
}: PageProps<"/learn/[course]">): Promise<Metadata> {
  const course = await loadCourse((await params).course);
  return { title: course.title, description: plainSummary(course.summary) };
}

export default async function CoursePage({ params }: PageProps<"/learn/[course]">) {
  const { course: slug } = await params;
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  const [course, viewer] = await Promise.all([
    loadCourse(slug),
    queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => null),
  ]);
  queryClient.setQueryData(courseQuery(slug, viewer?.id ?? null).queryKey, course);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <CourseDetail slug={slug} serverViewerId={viewer?.id ?? null} />
    </HydrationBoundary>
  );
}
