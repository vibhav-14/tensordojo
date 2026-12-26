"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { LessonDto, LessonRefDto } from "@tensordojo/shared";
import { courseArt } from "@/components/art/course-art";
import { onColor } from "@/components/art/cover";
import { IsoPicture } from "@/components/art/iso-picture";
import {
  AlertIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
} from "@/components/icons";
import { SymbolsUsedHere } from "@/components/notation/symbols-used-here";
import { GoDeeper } from "@/components/readings/go-deeper";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { useViewerId } from "@/lib/use-viewer-id";
import { CompleteToggle } from "./complete-toggle";
import { tableOfContents } from "./directives";
import { LessonMarkdown } from "./lesson-markdown";
import { MarkdownText } from "./markdown-text";
import { formatMinutes, lessonHref, lessonQuery, sameViewerPlaceholder } from "./queries";

const PAGE_CLASSES =
  "mx-auto grid w-full max-w-6xl gap-12 px-4 py-10 sm:px-6 xl:grid-cols-[minmax(0,1fr)_15rem]";
// About 70 characters a line: comfortable for long reading.
const COLUMN_CLASSES = "mx-auto flex w-full max-w-[42rem] min-w-0 flex-col gap-10";

function Breadcrumb({ lesson }: { lesson: LessonDto }) {
  const linkClasses = "rounded-sm transition-colors hover:text-fg";
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-fg-muted">
        <li>
          <Link href="/learn" className={linkClasses}>
            Learn
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li>
          <Link href={`/learn/${lesson.courseSlug}`} className={linkClasses}>
            {lesson.courseTitle}
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li>
          <Link href={`/learn/${lesson.courseSlug}#${lesson.moduleSlug}`} className={linkClasses}>
            {lesson.moduleTitle}
          </Link>
        </li>
      </ol>
    </nav>
  );
}

function Prerequisites({ lessons }: { lessons: LessonRefDto[] }) {
  if (lessons.length === 0) return null;
  return (
    <p className="text-sm text-fg-muted">
      <span className="font-medium text-fg">Before this: </span>
      {lessons.map((ref, index) => (
        <span key={`${ref.courseSlug}/${ref.slug}`}>
          {index > 0 ? ", " : null}
          <Link
            href={lessonHref(ref)}
            className="rounded-sm text-accent underline underline-offset-3 hover:text-accent-hover"
          >
            {ref.title}
          </Link>
        </span>
      ))}
    </p>
  );
}

function PracticePanel({ lesson, signedIn }: { lesson: LessonDto; signedIn: boolean }) {
  if (lesson.problems.length === 0) return null;
  const art = courseArt(lesson.courseSlug);
  return (
    <section
      aria-labelledby="lesson-practice"
      style={onColor(art.color)}
      className="flex items-center gap-6 rounded-xl p-6 text-ink"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h2 id="lesson-practice" className="text-2xl font-extrabold tracking-[-0.03em]">
          Practice this
        </h2>
        <p>Put the lesson into code with these problems.</p>
        <ul className="divide-y divide-ink/20">
          {lesson.problems.map((problem) => (
            <li key={problem.slug} className="flex items-center gap-3 py-2.5">
              <Link
                href={`/problems/${problem.slug}`}
                className="min-w-0 flex-1 rounded-sm font-semibold underline-offset-3 hover:underline"
              >
                {problem.title}
              </Link>
              {signedIn && problem.solved ? (
                <>
                  <CheckIcon className="shrink-0" />
                  <span className="sr-only">Solved</span>
                </>
              ) : null}
              <span className="text-sm capitalize">{problem.difficulty}</span>
            </li>
          ))}
        </ul>
      </div>
      <IsoPicture boxes={art.boxes} className="hidden h-36 w-40 shrink-0 sm:block" />
    </section>
  );
}

function LessonNav({ prev, next }: { prev: LessonRefDto | null; next: LessonRefDto | null }) {
  if (!prev && !next) return null;
  const cardClasses =
    "flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong";
  return (
    <nav aria-label="Lessons" className="grid gap-3 sm:grid-cols-2">
      {prev ? (
        <Link href={lessonHref(prev)} rel="prev" className={cardClasses}>
          <span className="inline-flex items-center gap-1 text-sm text-fg-muted">
            <ChevronLeftIcon width={14} height={14} />
            Previous
          </span>
          <span className="font-medium">{prev.title}</span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next ? (
        <Link href={lessonHref(next)} rel="next" className={cn(cardClasses, "sm:text-right")}>
          <span className="inline-flex items-center gap-1 text-sm text-fg-muted sm:justify-end">
            Next
            <ChevronRightIcon width={14} height={14} />
          </span>
          <span className="font-medium">{next.title}</span>
        </Link>
      ) : null}
    </nav>
  );
}

/** The lesson's h2 and h3 headings, sticky beside the text on wide screens. */
function TableOfContents({ markdown }: { markdown: string }) {
  const entries = tableOfContents(markdown);
  if (entries.length === 0) return null;
  return (
    <aside className="hidden xl:block">
      <nav aria-label="On this page" className="sticky top-20 flex flex-col gap-3">
        <p className="text-sm font-semibold">On this page</p>
        <ul className="flex flex-col gap-1.5 border-l border-border text-sm">
          {entries.map((entry) => (
            <li key={entry.id} className={entry.level === 3 ? "pl-6" : "pl-3"}>
              <a
                href={`#${entry.id}`}
                className="block rounded-sm text-fg-muted transition-colors hover:text-fg"
              >
                <MarkdownText inline>{entry.text}</MarkdownText>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

function LessonSkeleton() {
  return (
    <div aria-busy="true" className={PAGE_CLASSES}>
      <span className="sr-only">Loading lesson</span>
      <div className={COLUMN_CLASSES}>
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

/** One lesson: the text with its labs and checks, then practice, progress and navigation. */
export function LessonReader({
  courseSlug,
  lessonSlug,
  serverViewerId,
}: {
  courseSlug: string;
  lessonSlug: string;
  serverViewerId: string | null;
}) {
  const viewerId = useViewerId(serverViewerId);
  const query = useQuery({
    ...lessonQuery(courseSlug, lessonSlug, viewerId),
    placeholderData: sameViewerPlaceholder(viewerId),
  });
  const lesson = query.data;
  if (!lesson) {
    if (!query.isError) return <LessonSkeleton />;
    return (
      <div className={PAGE_CLASSES}>
        <div role="alert" className={COLUMN_CLASSES}>
          <EmptyState
            icon={<AlertIcon width={28} height={28} />}
            title="This lesson did not load"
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

  return (
    <div className={PAGE_CLASSES}>
      <article aria-labelledby="lesson-title" className={COLUMN_CLASSES}>
        <header className="flex flex-col gap-4">
          <Breadcrumb lesson={lesson} />
          <h1
            id="lesson-title"
            className="text-4xl leading-[1.05] font-extrabold tracking-[-0.03em] text-balance sm:text-5xl"
          >
            {lesson.title}
          </h1>
          <div className="text-lg text-pretty text-fg-muted">
            <MarkdownText>{lesson.summary}</MarkdownText>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-1.5 text-sm text-fg-muted tabular-nums">
              <ClockIcon width={14} height={14} aria-hidden="true" />
              {formatMinutes(lesson.estimatedMinutes)} read
            </span>
            {viewerId !== null && lesson.completed ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accepted">
                <CheckIcon width={14} height={14} strokeWidth={2.75} aria-hidden="true" />
                Completed
              </span>
            ) : null}
          </div>
          <Prerequisites lessons={lesson.prerequisites} />
          <SymbolsUsedHere notation={lesson.notation} />
        </header>

        <LessonMarkdown labs={lesson.labs}>{lesson.bodyMd}</LessonMarkdown>

        <PracticePanel lesson={lesson} signedIn={viewerId !== null} />

        <GoDeeper readings={lesson.readings} />

        <div className="flex flex-col gap-6 border-t border-border pt-6">
          <CompleteToggle lesson={lesson} viewerId={viewerId} />
          <LessonNav prev={lesson.prev} next={lesson.next} />
        </div>
      </article>
      <TableOfContents markdown={lesson.bodyMd} />
    </div>
  );
}
