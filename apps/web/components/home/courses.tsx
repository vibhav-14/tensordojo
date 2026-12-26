"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { CourseSummaryDto } from "@tensordojo/shared";
import { courseArt } from "@/components/art/course-art";
import { IsoPicture } from "@/components/art/iso-picture";
import { MarkdownText } from "@/components/learn/markdown-text";
import { coursesQuery, formatMinutes, plural } from "@/components/learn/queries";
import { cn } from "@/lib/cn";
import { useViewerId } from "@/lib/use-viewer-id";

/** The first sentence of a Markdown summary: the card has room for one. */
const firstSentence = (markdown: string) => /^[^]*?[.!?](?=\s|$)/.exec(markdown)?.[0] ?? markdown;

/** A wide card and a narrow one, then pairs; a last card without a partner takes the row. */
function columns(index: number, count: number): string {
  if (count > 1 && index === 0) return "lg:col-span-4";
  if (count > 1 && index === 1) return "lg:col-span-2";
  return count % 2 === 1 && index === count - 1 ? "sm:col-span-6" : "lg:col-span-3";
}

function CourseCard({
  course,
  signedIn,
  className,
}: {
  course: CourseSummaryDto;
  signedIn: boolean;
  className: string;
}) {
  const { color, boxes } = courseArt(course.slug);
  return (
    <li className={cn("col-span-6 sm:col-span-3", className)}>
      <Link
        href={`/learn/${course.slug}`}
        className="group flex h-full flex-col rounded-xl p-6 text-[#1a1650] transition-transform duration-200 hover:-translate-y-1"
        style={{ background: color }}
      >
        <IsoPicture boxes={boxes} className="mb-5 h-44 w-full" />
        <h3 className="text-2xl leading-tight font-extrabold tracking-[-0.03em] text-balance group-hover:underline">
          {course.title}
        </h3>
        <div className="mt-2 mb-5 max-w-[52ch] text-base leading-snug">
          <MarkdownText>{firstSentence(course.summary)}</MarkdownText>
        </div>
        <span aria-hidden="true" className="mt-auto flex flex-wrap gap-1">
          {Array.from({ length: course.lessonCount }, (_, i) => (
            <span
              key={i}
              className={cn(
                "size-2.5 rounded-[3px]",
                signedIn && i < course.completedCount ? "bg-[#1a1650]" : "bg-[#1a1650]/25",
              )}
            />
          ))}
        </span>
        <span className="mt-3 text-sm font-semibold">
          {signedIn ? `${course.completedCount} of ` : ""}
          {plural(course.lessonCount, "lesson", "lessons")}
          {signedIn ? " done" : ""}, {formatMinutes(course.estimatedMinutes)}
        </span>
      </Link>
    </li>
  );
}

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
      <ul className="mt-10 grid grid-cols-6 gap-4">
        {courses.map((course, i) => (
          <CourseCard
            key={course.slug}
            course={course}
            signedIn={Boolean(viewerId)}
            className={columns(i, courses.length)}
          />
        ))}
      </ul>
    </section>
  );
}
