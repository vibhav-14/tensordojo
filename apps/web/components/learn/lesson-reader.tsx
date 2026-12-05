"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { LessonDto, LessonRefDto } from "@tensordojo/shared";
import {
  AlertIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
} from "@/components/icons";
import { DifficultyBadge } from "@/components/ui/badge";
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

function NotationChips({ notation }: { notation: LessonDto["notation"] }) {
  if (notation.length === 0) return null;
  return (
    <section aria-labelledby="lesson-notation" className="flex flex-col gap-3">
      <h2 id="lesson-notation" className="text-lg font-semibold tracking-tight">
        Notation in this lesson
      </h2>
      <ul className="flex flex-wrap gap-2">
        {notation.map((entry) => (
          <li key={entry.slug}>
            <Link
              href={`/notation#${entry.slug}`}
              // The notation library is its own slice; no prefetch until a reader asks for it.
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm transition-colors hover:border-border-strong"
            >
              <span className="whitespace-nowrap text-fg">
                <MarkdownText inline>{`$${entry.symbolLatex}$`}</MarkdownText>
              </span>
              <span className="text-fg-muted">{entry.reading}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PracticePanel({ lesson, signedIn }: { lesson: LessonDto; signedIn: boolean }) {
  if (lesson.problems.length === 0) return null;
  return (
    <section
      aria-labelledby="lesson-practice"
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 id="lesson-practice" className="text-lg font-semibold tracking-tight">
          Practice this
        </h2>
        <p className="text-sm text-fg-muted">Put the lesson into code with these problems.</p>
      </div>
      <ul className="divide-y divide-border">
        {lesson.problems.map((problem) => (
          <li key={problem.slug} className="flex items-center gap-3 py-2.5">
            {signedIn && problem.solved ? (
              <CheckIcon className="shrink-0 text-accepted" aria-label="Solved" role="img" />
            ) : (
              <span aria-hidden="true" className="size-4 shrink-0" />
            )}
            <Link
              href={`/problems/${problem.slug}`}
              className="min-w-0 flex-1 rounded-sm font-medium transition-colors hover:text-accent"
            >
              {problem.title}
            </Link>
            <DifficultyBadge difficulty={problem.difficulty} />
          </li>
        ))}
      </ul>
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
          <span className="inline-flex items-center gap-1 text-xs text-fg-subtle uppercase">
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
          <span className="inline-flex items-center gap-1 text-xs text-fg-subtle uppercase sm:justify-end">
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
        <p className="font-mono text-xs tracking-wider text-fg-subtle uppercase">On this page</p>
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
            className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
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
        </header>

        <LessonMarkdown labs={lesson.labs}>{lesson.bodyMd}</LessonMarkdown>

        <NotationChips notation={lesson.notation} />
        <PracticePanel lesson={lesson} signedIn={viewerId !== null} />

        <div className="flex flex-col gap-6 border-t border-border pt-6">
          <CompleteToggle lesson={lesson} viewerId={viewerId} />
          <LessonNav prev={lesson.prev} next={lesson.next} />
        </div>
      </article>
      <TableOfContents markdown={lesson.bodyMd} />
    </div>
  );
}
