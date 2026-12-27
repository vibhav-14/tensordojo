"use client";

import { useQuery } from "@tanstack/react-query";
import { CourseCards } from "@/components/learn/course-card";
import { coursesQuery } from "@/components/learn/queries";
import { useViewerId } from "@/lib/use-viewer-id";

/** Every course that has lessons, one small square per lesson. */
export function HomeCourses({ serverViewerId }: { serverViewerId: string | null | undefined }) {
  const viewerId = useViewerId(serverViewerId);
  const { data } = useQuery({
    ...coursesQuery(viewerId ?? null),
    enabled: viewerId !== undefined,
  });
  const courses = data?.filter((course) => course.lessonCount > 0) ?? [];
  if (courses.length === 0) return null;
  return (
    <section
      aria-labelledby="courses-heading"
      className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6 lg:pb-28"
    >
      <h2
        id="courses-heading"
        className="text-3xl font-extrabold tracking-[-0.03em] text-balance sm:text-5xl"
      >
        Courses, built the same way
      </h2>
      <p className="mt-4 max-w-[52ch] text-lg text-pretty text-fg-muted">
        One small square is one lesson. {viewerId ? "Dark squares are the ones you finished." : ""}
      </p>
      <div className="mt-10">
        <CourseCards courses={courses} signedIn={Boolean(viewerId)} />
      </div>
    </section>
  );
}
