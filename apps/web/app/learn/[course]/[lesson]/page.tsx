import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { LessonReader } from "@/components/learn/lesson-reader";
import { fetchLesson, lessonQuery, plainSummary } from "@/components/learn/queries";
import { ApiError } from "@/lib/api";

/**
 * One fetch per request, shared by generateMetadata and the page, with the visitor's cookie
 * forwarded so completion and solved marks are theirs. A missing lesson renders this
 * segment's not-found page; any other failure reaches the error boundary.
 */
const loadLesson = cache(async (course: string, lesson: string) => {
  const cookie = (await headers()).get("cookie") ?? undefined;
  try {
    return await fetchLesson(course, lesson, { cookie });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({
  params,
}: PageProps<"/learn/[course]/[lesson]">): Promise<Metadata> {
  const { course, lesson } = await params;
  const found = await loadLesson(course, lesson);
  return {
    title: `${found.title} · ${found.courseTitle}`,
    description: plainSummary(found.summary),
  };
}

export default async function LessonPage({ params }: PageProps<"/learn/[course]/[lesson]">) {
  const { course, lesson } = await params;
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  const [found, viewer] = await Promise.all([
    loadLesson(course, lesson),
    queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => null),
  ]);
  queryClient.setQueryData(lessonQuery(course, lesson, viewer?.id ?? null).queryKey, found);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <LessonReader courseSlug={course} lessonSlug={lesson} serverViewerId={viewer?.id ?? null} />
    </HydrationBoundary>
  );
}
