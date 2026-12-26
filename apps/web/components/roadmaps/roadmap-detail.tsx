"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { RoadmapDto, RoadmapStepDto } from "@tensordojo/shared";
import { roadmapArt } from "@/components/art/course-art";
import { Cover } from "@/components/art/cover";
import { AlertIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { LessonCells, lessonsText } from "@/components/learn/lesson-cells";
import { MarkdownText } from "@/components/learn/markdown-text";
import { Markdown } from "@/components/markdown/markdown";
import { demoteHeadings } from "@/components/study-plans/markdown-headings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useViewerId } from "@/lib/use-viewer-id";
import { LESSON_PREFETCH, lessonHref, nextLesson, roadmapQuery, sectionLabel } from "./queries";
import { RoadmapNotFound } from "./roadmap-not-found";

type StepLesson = RoadmapStepDto["lessons"][number];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const sameLesson = (a: StepLesson | null, b: StepLesson) =>
  a !== null && a.courseSlug === b.courseSlug && a.slug === b.slug;

const DONE_CLASSES = "border-ink/30 bg-[var(--done)] text-ink";

/** A block on the path: its number, or lit with a tick once every lesson in it is completed. */
function Milestone({ number, done }: { number: number; done: boolean }) {
  return (
    <span
      className={cn(
        "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-md border-2 text-sm font-semibold tabular-nums",
        done ? DONE_CLASSES : "border-border-strong bg-bg text-fg",
      )}
    >
      {done ? (
        <CheckIcon width={18} height={18} strokeWidth={2.75} />
      ) : (
        <span aria-hidden="true">{number}</span>
      )}
      {done ? <span className="sr-only">Step {number}, completed</span> : null}
    </span>
  );
}

function LessonRow({
  lesson,
  isNext,
  signedIn,
}: {
  lesson: StepLesson;
  isNext: boolean;
  signedIn: boolean;
}) {
  return (
    <li className={cn("flex items-center gap-3 px-4 py-3", isNext && "bg-accent-soft")}>
      {/* A visitor has no progress to show. */}
      {signedIn ? (
        <span
          className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded-[5px] border",
            lesson.completed ? DONE_CLASSES : "border-border-strong",
          )}
        >
          {lesson.completed ? <CheckIcon width={12} height={12} strokeWidth={3} /> : null}
          <span className="sr-only">{lesson.completed ? "Completed" : "Not completed"}</span>
        </span>
      ) : null}
      <Link
        href={lessonHref(lesson)}
        prefetch={LESSON_PREFETCH}
        className="min-w-0 flex-1 rounded-sm font-medium text-fg transition-colors hover:text-accent"
      >
        {lesson.title}
      </Link>
      {isNext ? <Badge tone="accent">Next up</Badge> : null}
    </li>
  );
}

/** Where to go next: the first incomplete lesson, or a finished state once there is none. */
function NextUp({ roadmap, next }: { roadmap: RoadmapDto; next: StepLesson | null }) {
  if (roadmap.lessonCount === 0) return null;
  if (!next) {
    return (
      <p className="flex items-center gap-2 font-semibold">
        <CheckIcon width={18} height={18} strokeWidth={2.5} />
        Roadmap completed
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Button asChild variant="ink" size="lg" className="self-start">
        <Link href={lessonHref(next)} prefetch={LESSON_PREFETCH}>
          {roadmap.completedCount === 0 ? "Start the roadmap" : "Continue"}
          <ChevronRightIcon />
        </Link>
      </Button>
      <p className="text-sm">Next up: {next.title}</p>
    </div>
  );
}

const PAGE_CLASSES = "mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6";

function RoadmapDetailSkeleton() {
  return (
    <div aria-busy="true" className={PAGE_CLASSES}>
      <span className="sr-only">Loading roadmap</span>
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-96 rounded-xl" />
      <Skeleton className="h-48" />
    </div>
  );
}

/** One roadmap: its summary, the viewer's progress and the steps as a vertical milestone path. */
export function RoadmapDetail({
  slug,
  serverViewerId,
}: {
  slug: string;
  serverViewerId: string | null;
}) {
  const viewerId = useViewerId(serverViewerId);
  const signedIn = viewerId !== null;
  // The page hands over the server's copy; this keeps it current after sign-in or sign-out.
  // No placeholder from the previous key: that would show another viewer's progress.
  const query = useQuery(roadmapQuery(slug, viewerId));
  const roadmap = query.data;
  if (!roadmap) {
    if (!query.isError) return <RoadmapDetailSkeleton />;
    // Retired since the page was rendered: say so, rather than offer a retry that cannot work.
    if (query.error instanceof ApiError && query.error.status === 404) return <RoadmapNotFound />;
    return (
      <div className={PAGE_CLASSES}>
        <div role="alert">
          <EmptyState
            icon={<AlertIcon width={28} height={28} />}
            title="This roadmap did not load"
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

  const next = nextLesson(roadmap);
  const signInHref = `/auth?redirect=${encodeURIComponent(`/roadmaps/${slug}`)}`;

  return (
    <div className={PAGE_CLASSES} style={{ "--done": roadmapArt.color } as CSSProperties}>
      <nav aria-label="Breadcrumb">
        <Link
          href="/roadmaps"
          className="inline-flex items-center gap-1 rounded-sm text-sm text-fg-muted transition-colors hover:text-fg"
        >
          <ChevronLeftIcon />
          All roadmaps
        </Link>
      </nav>

      <Cover art={roadmapArt}>
        <h1 className="text-4xl leading-none font-extrabold tracking-[-0.03em] text-balance [overflow-wrap:anywhere] sm:text-5xl">
          {roadmap.title}
        </h1>
        <div className="flex max-w-[60ch] flex-col gap-3 text-lg leading-snug text-pretty">
          <MarkdownText>{roadmap.summary}</MarkdownText>
        </div>
        <LessonCells
          total={roadmap.lessonCount}
          completed={roadmap.completedCount}
          label={signedIn ? `${roadmap.title} progress` : undefined}
        />
        <p className="text-sm font-semibold tabular-nums">
          {sectionLabel(roadmap.section)} · {plural(roadmap.steps.length, "step", "steps")} ·{" "}
          {lessonsText(signedIn, roadmap)} ·{" "}
          <Link href="/topics/map" className="rounded-sm underline underline-offset-3">
            See how lessons connect
          </Link>
        </p>
        <NextUp roadmap={roadmap} next={next} />
        {signedIn ? null : (
          <p className="text-sm">
            <Link
              href={signInHref}
              className="rounded-sm font-semibold underline underline-offset-3"
            >
              Sign in
            </Link>{" "}
            to keep track of the lessons you have completed.
          </p>
        )}
      </Cover>

      <ol className="relative flex flex-col gap-10">
        {/* The path itself: one line behind the milestones, from the first to the last. */}
        <span
          aria-hidden="true"
          className="absolute top-5 bottom-5 left-5 w-0.5 -translate-x-1/2 bg-border"
        />
        {roadmap.steps.map((step, index) => {
          const number = index + 1;
          const headingId = `step-${number}`;
          const completed = step.lessons.filter((l) => l.completed).length;
          const done = step.lessons.length > 0 && completed === step.lessons.length;
          return (
            <li key={headingId} className="relative flex gap-4 sm:gap-6">
              <Milestone number={number} done={done} />
              <section
                aria-labelledby={headingId}
                className="flex min-w-0 flex-1 flex-col gap-3 pt-1"
              >
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold text-fg-muted tabular-nums">
                    Step {number}
                    {signedIn && step.lessons.length > 0
                      ? ` · ${completed}/${step.lessons.length} completed`
                      : null}
                  </p>
                  <h2
                    id={headingId}
                    className="text-2xl font-extrabold tracking-[-0.03em] text-balance"
                  >
                    {step.title}
                  </h2>
                  <Markdown className="max-w-2xl text-sm text-fg-muted">
                    {demoteHeadings(step.description)}
                  </Markdown>
                </div>
                {step.lessons.length > 0 ? (
                  <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
                    {step.lessons.map((lesson) => (
                      <LessonRow
                        key={`${lesson.courseSlug}/${lesson.slug}`}
                        lesson={lesson}
                        isNext={sameLesson(next, lesson)}
                        signedIn={signedIn}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-fg-muted">
                    The lessons for this step are being rewritten.
                  </p>
                )}
              </section>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
