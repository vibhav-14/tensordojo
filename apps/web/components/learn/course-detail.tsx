"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { CourseDto } from "@tensordojo/shared";
import { AlertIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewerId } from "@/lib/use-viewer-id";
import { SECTIONS } from "./course-index";
import { CourseProgress, LessonMark } from "./course-progress";
import { MarkdownText } from "./markdown-text";
import {
  courseQuery,
  firstUnfinished,
  formatMinutes,
  lessonHref,
  plural,
  sameViewerPlaceholder,
} from "./queries";

const PAGE_CLASSES = "mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6";

/** Start, Continue or a finished state, pointing at the first unfinished lesson. */
function NextStep({ course }: { course: CourseDto }) {
  const next = firstUnfinished(course);
  if (course.lessonCount === 0) return null;
  if (!next) {
    return (
      <p className="flex items-center gap-2 font-medium text-accepted">
        <CheckIcon width={18} height={18} strokeWidth={2.5} />
        Course complete
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Button asChild size="lg" className="w-full">
        <Link href={lessonHref(next)}>
          {course.completedCount === 0 ? "Start the course" : "Continue"}
          <ChevronRightIcon />
        </Link>
      </Button>
      <p className="text-sm text-fg-muted">
        Up next: <span className="text-fg">{next.title}</span>
      </p>
    </div>
  );
}

function CourseDetailSkeleton() {
  return (
    <div aria-busy="true" className={PAGE_CLASSES}>
      <span className="sr-only">Loading course</span>
      <Skeleton className="h-4 w-32" />
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
        <Skeleton className="h-40" />
      </div>
      <Skeleton className="h-48" />
    </div>
  );
}

/** One course: its summary, the viewer's progress and the modules as an ordered path. */
export function CourseDetail({
  slug,
  serverViewerId,
}: {
  slug: string;
  serverViewerId: string | null;
}) {
  const viewerId = useViewerId(serverViewerId);
  const signedIn = viewerId !== null;
  const query = useQuery({
    ...courseQuery(slug, viewerId),
    placeholderData: sameViewerPlaceholder(viewerId),
  });
  const course = query.data;
  if (!course) {
    if (!query.isError) return <CourseDetailSkeleton />;
    return (
      <div className={PAGE_CLASSES}>
        <div role="alert">
          <EmptyState
            icon={<AlertIcon width={28} height={28} />}
            title="This course did not load"
            description={query.error.message}
            action={
              <Button loading={query.isFetching} onClick={() => void query.refetch()}>
                Try again
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  // Lessons are numbered through the whole course, not per module.
  const firstSteps = course.modules.map((_, index) =>
    course.modules.slice(0, index).reduce((n, m) => n + m.lessons.length, 1),
  );
  const sectionTitle = SECTIONS.find((s) => s.section === course.section)?.title ?? "Learn";
  const signInHref = `/auth?redirect=${encodeURIComponent(`/learn/${slug}`)}`;

  return (
    <div className={PAGE_CLASSES}>
      <nav aria-label="Breadcrumb">
        <Link
          href="/learn"
          className="inline-flex items-center gap-1 rounded-sm text-sm text-fg-muted transition-colors hover:text-fg"
        >
          <ChevronLeftIcon />
          All courses
        </Link>
      </nav>

      <header className="grid gap-8 md:grid-cols-[minmax(0,1fr)_18rem] md:items-start">
        <div className="flex flex-col gap-4">
          <p className="font-mono text-xs tracking-wider text-fg-subtle uppercase">
            {sectionTitle}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {course.title}
          </h1>
          <div className="prose-dojo max-w-2xl text-fg-muted">
            <MarkdownText>{course.summary}</MarkdownText>
          </div>
          <p className="text-sm text-fg-muted tabular-nums">
            {plural(course.moduleCount, "module", "modules")} ·{" "}
            {plural(course.lessonCount, "lesson", "lessons")} ·{" "}
            {formatMinutes(course.estimatedMinutes)}
          </p>
        </div>
        <aside
          aria-label="Your progress"
          className="flex flex-col gap-5 rounded-lg border border-border bg-surface p-5 shadow-sm"
        >
          {signedIn ? (
            <CourseProgress
              completed={course.completedCount}
              total={course.lessonCount}
              label={`${course.title} progress`}
            />
          ) : (
            <p className="text-sm text-fg-muted">
              <Link
                href={signInHref}
                className="rounded-sm font-medium text-accent underline underline-offset-3 hover:text-accent-hover"
              >
                Sign in
              </Link>{" "}
              to keep track of the lessons you finish.
            </p>
          )}
          <NextStep course={course} />
        </aside>
      </header>

      <ol className="flex flex-col gap-10">
        {course.modules.map((courseModule, index) => {
          const headingId = `module-${courseModule.slug}`;
          const done = courseModule.lessons.filter((l) => l.completed).length;
          return (
            <li key={courseModule.slug}>
              <section
                id={courseModule.slug}
                aria-labelledby={headingId}
                className="flex scroll-mt-20 flex-col gap-3"
              >
                <div className="flex flex-col gap-1">
                  <p className="font-mono text-xs tracking-wider text-fg-subtle uppercase">
                    Module {index + 1}
                    {signedIn ? ` · ${done}/${courseModule.lessons.length} done` : null}
                  </p>
                  <h2 id={headingId} className="text-xl font-semibold tracking-tight">
                    {courseModule.title}
                  </h2>
                  <div className="prose-dojo max-w-2xl text-sm text-fg-muted">
                    <MarkdownText>{courseModule.summary}</MarkdownText>
                  </div>
                </div>
                <ol className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
                  {courseModule.lessons.map((lesson, position) => (
                    <li key={lesson.slug} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                      <LessonMark
                        step={firstSteps[index]! + position}
                        completed={signedIn ? lesson.completed : null}
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <Link
                          href={lessonHref({ courseSlug: course.slug, slug: lesson.slug })}
                          className="rounded-sm font-medium text-fg transition-colors hover:text-accent"
                        >
                          {lesson.title}
                        </Link>
                        <p className="line-clamp-2 text-sm text-fg-muted">
                          <MarkdownText inline>{lesson.summary}</MarkdownText>
                        </p>
                      </div>
                      <span className="shrink-0 pt-0.5 text-sm text-fg-muted tabular-nums">
                        {formatMinutes(lesson.estimatedMinutes)}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
