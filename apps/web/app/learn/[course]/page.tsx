import type { Metadata } from "next";
import { cache } from "react";
import { QueryClient } from "@tanstack/react-query";
import { CourseDetail } from "@/components/learn/course-detail";
import { courseQuery, coursesQuery, plainSummary } from "@/components/learn/queries";
import { Prebuilt } from "@/lib/prebuilt";

export const dynamicParams = false;

export async function generateStaticParams() {
  const courses = await new QueryClient().fetchQuery(coursesQuery(null));
  return courses.map(({ slug }) => ({ course: slug }));
}

/** Fetched once for both the metadata and the page. */
const loadCourse = cache((slug: string) => new QueryClient().fetchQuery(courseQuery(slug, null)));

export async function generateMetadata({
  params,
}: PageProps<"/learn/[course]">): Promise<Metadata> {
  const course = await loadCourse((await params).course);
  return { title: course.title, description: plainSummary(course.summary) };
}

export default async function CoursePage({ params }: PageProps<"/learn/[course]">) {
  const { course: slug } = await params;
  const course = await loadCourse(slug);
  return (
    <Prebuilt load={(client) => client.setQueryData(courseQuery(slug, null).queryKey, course)}>
      <CourseDetail slug={slug} />
    </Prebuilt>
  );
}
