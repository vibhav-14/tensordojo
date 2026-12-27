import type { Metadata } from "next";
import { cache } from "react";
import { QueryClient } from "@tanstack/react-query";
import { LessonReader } from "@/components/learn/lesson-reader";
import { courseQuery, coursesQuery, lessonQuery, plainSummary } from "@/components/learn/queries";
import { Prebuilt } from "@/lib/prebuilt";

export const dynamicParams = false;

export async function generateStaticParams() {
  const client = new QueryClient();
  const courses = await client.fetchQuery(coursesQuery(null));
  const details = await Promise.all(
    courses.map(({ slug }) => client.fetchQuery(courseQuery(slug, null))),
  );
  return details.flatMap(({ slug, modules }) =>
    modules.flatMap(({ lessons }) =>
      lessons.map((lesson) => ({ course: slug, lesson: lesson.slug })),
    ),
  );
}

/** Fetched once for both the metadata and the page. */
const loadLesson = cache((course: string, lesson: string) =>
  new QueryClient().fetchQuery(lessonQuery(course, lesson, null)),
);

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
  const found = await loadLesson(course, lesson);
  return (
    <Prebuilt
      load={(client) => client.setQueryData(lessonQuery(course, lesson, null).queryKey, found)}
    >
      <LessonReader courseSlug={course} lessonSlug={lesson} />
    </Prebuilt>
  );
}
