"use client";

import { CourseCards } from "@/components/learn/course-card";
import { coursesQuery } from "@/components/learn/queries";
import { useViewerQuery } from "@/lib/viewer-query";

/** Every course that has lessons, one small square per lesson. */
export function HomeCourses() {
  const { data, viewerId } = useViewerQuery(coursesQuery);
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
