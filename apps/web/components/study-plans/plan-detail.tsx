"use client";

import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ProblemSummaryDto, StudyPlanDto } from "@tensordojo/shared";
import { AlertIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown/markdown";
import { Badge, DifficultyBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { demoteHeadings } from "./markdown-headings";
import { PlanProgress } from "./plan-progress";
import { nextUnsolved, studyPlanQuery } from "./queries";
import { useViewerId } from "@/lib/use-viewer-id";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A step on the path: a tick once solved, otherwise the problem's number in the plan. */
function StepMark({ step, solved }: { step: number; solved: boolean }) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
        solved
          ? "border-accepted/50 bg-accepted/15 text-accepted"
          : "border-border-strong text-fg-muted",
      )}
    >
      {solved ? (
        <CheckIcon width={14} height={14} strokeWidth={2.75} />
      ) : (
        <span aria-hidden="true">{step}</span>
      )}
      <span className="sr-only">{solved ? "Solved" : "Not solved"}</span>
    </span>
  );
}

function ProblemRow({ problem, step }: { problem: ProblemSummaryDto; step: number }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <StepMark step={step} solved={problem.solved} />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
        <Link
          href={`/problems/${problem.slug}`}
          className="rounded-sm font-medium text-fg transition-colors hover:text-accent"
        >
          {problem.title}
        </Link>
        {problem.isPremium ? <Badge tone="accent">Pro</Badge> : null}
      </div>
      <DifficultyBadge difficulty={problem.difficulty} />
    </li>
  );
}

/** Where to go next: the first unsolved problem, or a finished state once there is none. */
function NextStep({ plan }: { plan: StudyPlanDto }) {
  const next = nextUnsolved(plan);
  // A plan whose problems were all archived has nothing to finish.
  if (plan.problemCount === 0) return null;
  if (!next) {
    return (
      <p className="flex items-center gap-2 font-medium text-accepted">
        <CheckIcon width={18} height={18} strokeWidth={2.5} />
        Completed
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Button asChild size="lg" className="w-full">
        <Link href={`/problems/${next.slug}`}>
          {plan.solvedCount === 0 ? "Start the plan" : "Continue"}
          <ChevronRightIcon />
        </Link>
      </Button>
      <p className="text-sm text-fg-muted">
        Up next: <span className="text-fg">{next.title}</span>
      </p>
    </div>
  );
}

const PAGE_CLASSES = "mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6";

/** Stands in for the plan while it loads, at roughly the header's and a section's size. */
function PlanDetailSkeleton() {
  return (
    <div aria-busy="true" className={PAGE_CLASSES}>
      <span className="sr-only">Loading study plan</span>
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

/** One plan: its description, the viewer's progress and the sections as an ordered path. */
export function PlanDetail({
  slug,
  serverViewerId,
}: {
  slug: string;
  serverViewerId: string | null;
}) {
  const viewerId = useViewerId(serverViewerId);
  const signedIn = viewerId !== null;
  // The page hands over the server's copy; this keeps it current after sign-in or sign-out,
  // showing the last copy while another viewer's loads.
  const query = useQuery({ ...studyPlanQuery(slug, viewerId), placeholderData: keepPreviousData });
  const plan = query.data;
  if (!plan) {
    if (!query.isError) return <PlanDetailSkeleton />;
    return (
      <div className={PAGE_CLASSES}>
        <div role="alert">
          <EmptyState
            icon={<AlertIcon width={28} height={28} />}
            title="This study plan did not load"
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

  // Problems are numbered through the whole plan, not per section.
  const firstSteps = plan.sections.map((_, index) =>
    plan.sections.slice(0, index).reduce((n, s) => n + s.problems.length, 1),
  );
  const signInHref = `/auth?redirect=${encodeURIComponent(`/study-plans/${slug}`)}`;

  return (
    <div className={PAGE_CLASSES}>
      <nav aria-label="Breadcrumb">
        <Link
          href="/study-plans"
          className="inline-flex items-center gap-1 rounded-sm text-sm text-fg-muted transition-colors hover:text-fg"
        >
          <ChevronLeftIcon />
          All study plans
        </Link>
      </nav>

      <header className="grid gap-8 md:grid-cols-[minmax(0,1fr)_18rem] md:items-start">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              {plan.title}
            </h1>
            {plan.isPremium ? <Badge tone="accent">Pro</Badge> : null}
          </div>
          <Markdown className="max-w-2xl text-fg-muted">
            {demoteHeadings(plan.description)}
          </Markdown>
          <p className="text-sm text-fg-muted tabular-nums">
            {plural(plan.problemCount, "problem", "problems")} ·{" "}
            {plural(plan.sections.length, "section", "sections")}
          </p>
        </div>
        <aside
          aria-label="Your progress"
          className="flex flex-col gap-5 rounded-lg border border-border bg-surface p-5 shadow-sm"
        >
          {signedIn ? (
            <PlanProgress
              solved={plan.solvedCount}
              total={plan.problemCount}
              label={`${plan.title} progress`}
            />
          ) : (
            <p className="text-sm text-fg-muted">
              <Link
                href={signInHref}
                className="rounded-sm font-medium text-accent underline underline-offset-3 hover:text-accent-hover"
              >
                Sign in
              </Link>{" "}
              to keep track of the problems you have solved.
            </p>
          )}
          <NextStep plan={plan} />
        </aside>
      </header>

      <ol className="flex flex-col gap-8">
        {plan.sections.map((section, index) => {
          const headingId = `section-${index + 1}`;
          const solved = section.problems.filter((p) => p.solved).length;
          return (
            <li key={headingId}>
              <section aria-labelledby={headingId} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <p className="font-mono text-xs tracking-wider text-fg-subtle uppercase">
                    Section {index + 1}
                    {signedIn ? ` · ${solved}/${section.problems.length} solved` : null}
                  </p>
                  <h2 id={headingId} className="text-xl font-semibold tracking-tight">
                    {section.title}
                  </h2>
                  {section.description ? (
                    <Markdown className="max-w-2xl text-sm text-fg-muted">
                      {demoteHeadings(section.description)}
                    </Markdown>
                  ) : null}
                </div>
                <ol className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
                  {section.problems.map((problem, position) => (
                    <ProblemRow
                      key={problem.slug}
                      problem={problem}
                      step={firstSteps[index]! + position}
                    />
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
