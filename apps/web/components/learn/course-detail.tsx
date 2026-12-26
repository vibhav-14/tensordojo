"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { CourseDto } from "@tensordojo/shared";
import { courseArt } from "@/components/art/course-art";
import { Cover } from "@/components/art/cover";
import { AlertIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewerId } from "@/lib/use-viewer-id";
import { SECTIONS } from "./course-index";
import { LessonCells, lessonsDone } from "./lesson-cells";
import { LessonMark } from "./lesson-mark";
import { MarkdownText } from "./markdown-text";
import { courseQuery, formatMinutes, lessonHref, plural, sameViewerPlaceholder } from "./queries";

const PAGE_CLASSES = "mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6";

/** Start, Continue or a finished state, pointing at the first unfinished lesson. */
function NextStep({ course }: { course: CourseDto }) {
  const next = course.nextLesson;
  if (course.lessonCount === 0) return null;
  if (!next) {
    return (
      <p className="flex items-center gap-2 font-semibold">
        <CheckIcon width={18} height={18} strokeWidth={2.5} />
        Course complete
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Button asChild variant="ink" size="lg" className="self-start">
        <Link href={lessonHref(next)}>
          {course.completedCount === 0 ? "Start the course" : "Continue"}
          <ChevronRightIcon />
        </Link>
      </Button>
      <p className="text-sm">Up next: {next.title}</p>
    </div>
  );
}

function CourseDetailSkeleton() {
  return (
    <div aria-busy="true" className={PAGE_CLASSES}>
      <span className="sr-only">Loading course</span>
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-96 rounded-xl" />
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
  const art = courseArt(slug);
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

      <Cover art={art}>
        <h1 className="text-4xl leading-none font-extrabold tracking-[-0.03em] text-balance sm:text-5xl">
          {course.title}
        </h1>
        <div className="flex max-w-[60ch] flex-col gap-3 text-lg leading-snug text-pretty">
          <MarkdownText>{course.summary}</MarkdownText>
        </div>
        <LessonCells
          total={course.lessonCount}
          completed={course.completedCount}
          label={signedIn ? `${course.title} progress` : undefined}
        />
        <p className="text-sm font-semibold tabular-nums">
          {sectionTitle} · {plural(course.moduleCount, "module", "modules")} ·{" "}
          {signedIn
            ? lessonsDone(course.completedCount, course.lessonCount)
            : plural(course.lessonCount, "lesson", "lessons")}{" "}
          · {formatMinutes(course.estimatedMinutes)}
        </p>
        <NextStep course={course} />
        {signedIn ? null : (
          <p className="text-sm">
            <Link
              href={signInHref}
              className="rounded-sm font-semibold underline underline-offset-3"
            >
              Sign in
            </Link>{" "}
            to keep track of the lessons you finish.
          </p>
        )}
      </Cover>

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
                  <p className="text-sm font-semibold text-fg-muted tabular-nums">
                    Module {index + 1}
                    {signedIn ? ` · ${done}/${courseModule.lessons.length} done` : null}
                  </p>
                  <h2 id={headingId} className="text-2xl font-extrabold tracking-[-0.03em]">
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
                        color={art.color}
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
