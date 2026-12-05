"use client";

import Link from "next/link";
import { useQueries, useQuery } from "@tanstack/react-query";
import type { CourseDto, CourseSummaryDto, StudySection } from "@tensordojo/shared";
import { AlertIcon, ChevronRightIcon, ClockIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewerId } from "@/lib/use-viewer-id";
import { CourseProgress } from "./course-progress";
import { MarkdownText } from "./markdown-text";
import {
  courseQuery,
  coursesQuery,
  firstUnfinished,
  formatMinutes,
  lessonHref,
  plural,
  sameViewerPlaceholder,
} from "./queries";

export const SECTIONS: { section: StudySection; title: string; blurb: string }[] = [
  {
    section: "learn",
    title: "Learn",
    blurb:
      "The ideas behind the practice problems, from the notation up. Each lesson links to the problems that put it into code.",
  },
  {
    section: "build",
    title: "Build in production",
    blurb:
      "What changes when a model has to serve real users: latency, cost, drift, failure and the systems around the model.",
  },
];

/** Where a course card sends the reader: the first unfinished lesson, or the course itself. */
function nextStep(summary: CourseSummaryDto, detail: CourseDto | undefined) {
  const next = detail ? firstUnfinished(detail) : null;
  if (summary.lessonCount > 0 && summary.completedCount === summary.lessonCount) {
    return { label: "Review", href: `/learn/${summary.slug}` };
  }
  const label = summary.completedCount === 0 ? "Start" : "Continue";
  return { label, href: next ? lessonHref(next) : `/learn/${summary.slug}` };
}

function CourseCard({
  course,
  detail,
  signedIn,
}: {
  course: CourseSummaryDto;
  detail: CourseDto | undefined;
  signedIn: boolean;
}) {
  const titleId = `course-${course.slug}`;
  const step = nextStep(course, detail);
  return (
    <li>
      <article
        aria-labelledby={titleId}
        className="flex h-full flex-col gap-4 rounded-lg border border-border bg-surface p-6 shadow-sm transition-colors hover:border-border-strong"
      >
        <h3 id={titleId} className="text-xl font-semibold tracking-tight text-balance">
          <Link
            href={`/learn/${course.slug}`}
            className="group inline-flex items-center gap-1 rounded-sm hover:text-accent"
          >
            {course.title}
            <ChevronRightIcon className="text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
          </Link>
        </h3>
        <div className="prose-dojo text-sm text-fg-muted [&_p]:text-fg-muted">
          <MarkdownText>{course.summary.split(/\n\s*\n/)[0] ?? ""}</MarkdownText>
        </div>
        <div className="mt-auto flex flex-col gap-4 border-t border-border pt-4">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted tabular-nums">
            <span>{plural(course.lessonCount, "lesson", "lessons")}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <ClockIcon width={14} height={14} aria-hidden="true" />
              {formatMinutes(course.estimatedMinutes)}
            </span>
          </p>
          {signedIn ? (
            <CourseProgress
              completed={course.completedCount}
              total={course.lessonCount}
              label={`${course.title} progress`}
            />
          ) : null}
          <Button asChild variant={course.completedCount > 0 ? "primary" : "secondary"}>
            <Link href={step.href} aria-label={`${step.label} ${course.title}`}>
              {step.label}
              <ChevronRightIcon />
            </Link>
          </Button>
        </div>
      </article>
    </li>
  );
}

function IndexSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only">Loading courses</span>
      <Skeleton className="h-64" />
      <Skeleton className="h-64" />
    </div>
  );
}

/** The study home: the courses of each section, with the viewer's progress. */
export function CourseIndex({ serverViewerId }: { serverViewerId: string | null }) {
  const viewerId = useViewerId(serverViewerId);
  const signedIn = viewerId !== null;
  const placeholderData = sameViewerPlaceholder(viewerId);
  const query = useQuery({ ...coursesQuery(viewerId), placeholderData });
  const courses = query.data;
  // Each card's Continue link needs the course's lessons; the page prefetches them all.
  const details = useQueries({
    queries: (courses ?? []).map((c) => ({
      ...courseQuery(c.slug, viewerId),
      placeholderData,
    })),
  });

  if (!courses) {
    if (!query.isError) return <IndexSkeleton />;
    return (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="The courses did not load"
          description={query.error.message}
          action={
            <Button loading={query.isFetching} onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  const detailBySlug = new Map(
    details.flatMap((d) => (d.data ? [[d.data.slug, d.data] as const] : [])),
  );
  return (
    <div className="flex flex-col gap-14">
      {SECTIONS.map(({ section, title, blurb }) => {
        const inSection = courses.filter((c) => c.section === section);
        const headingId = `section-${section}`;
        return (
          <section key={section} aria-labelledby={headingId} className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <h2 id={headingId} className="text-2xl font-semibold tracking-tight">
                {title}
              </h2>
              <p className="max-w-2xl text-pretty text-fg-muted">{blurb}</p>
            </div>
            {inSection.length === 0 ? (
              <p className="text-sm text-fg-muted">The first courses here are on their way.</p>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {inSection.map((c) => (
                  <CourseCard
                    key={c.slug}
                    course={c}
                    detail={detailBySlug.get(c.slug)}
                    signedIn={signedIn}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
