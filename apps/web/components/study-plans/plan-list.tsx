"use client";

import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { StudyPlanSummaryDto } from "@tensordojo/shared";
import { AlertIcon, ChevronRightIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { demoteHeadings } from "./markdown-headings";
import { PlanProgress } from "./plan-progress";
import { studyPlansQuery } from "./queries";
import { useViewerId } from "@/lib/use-viewer-id";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function PlanCard({ plan, signedIn }: { plan: StudyPlanSummaryDto; signedIn: boolean }) {
  const titleId = `plan-${plan.slug}`;
  return (
    <li>
      <article
        aria-labelledby={titleId}
        className="flex h-full flex-col gap-4 rounded-lg border border-border bg-surface p-6 shadow-sm transition-colors hover:border-border-strong"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-semibold tracking-tight text-balance">
            <Link
              href={`/study-plans/${plan.slug}`}
              className="group inline-flex items-center gap-1 rounded-sm hover:text-accent"
            >
              {plan.title}
              <ChevronRightIcon className="text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
            </Link>
          </h2>
          {plan.isPremium ? <Badge tone="accent">Pro</Badge> : null}
        </div>
        <Markdown className="text-sm text-fg-muted [&_p]:text-fg-muted">
          {demoteHeadings(plan.description)}
        </Markdown>
        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
          <p className="text-sm text-fg-muted tabular-nums">
            {plural(plan.problemCount, "problem", "problems")}
          </p>
          {signedIn ? (
            <PlanProgress
              solved={plan.solvedCount}
              total={plan.problemCount}
              label={`${plan.title} progress`}
            />
          ) : null}
        </div>
      </article>
    </li>
  );
}

function PlanListSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-5 md:grid-cols-2">
      <span className="sr-only">Loading study plans</span>
      {[0, 1].map((key) => (
        <div key={key} className="flex flex-col gap-4 rounded-lg border border-border p-6">
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="mt-4 h-4 w-24" />
        </div>
      ))}
    </div>
  );
}

/** Every study plan as a card; signed-in viewers also see how far they are in each. */
export function PlanList({ serverViewerId }: { serverViewerId: string | null }) {
  const viewerId = useViewerId(serverViewerId);
  // Keeps the last copy on screen while another viewer's loads (after sign-in, say).
  const plans = useQuery({ ...studyPlansQuery(viewerId), placeholderData: keepPreviousData });

  if (plans.data) {
    if (plans.data.length === 0) {
      return (
        <EmptyState
          title="No study plans yet"
          description="Plans are on their way. Meanwhile, every problem is in the catalogue."
          action={
            <Button asChild>
              <Link href="/problems">Browse problems</Link>
            </Button>
          }
        />
      );
    }
    return (
      <ul className="grid gap-5 md:grid-cols-2">
        {plans.data.map((plan) => (
          <PlanCard key={plan.slug} plan={plan} signedIn={viewerId !== null} />
        ))}
      </ul>
    );
  }
  if (plans.isError) {
    return (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="The study plans did not load"
          description={plans.error.message}
          action={
            <Button loading={plans.isFetching} onClick={() => void plans.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }
  return <PlanListSkeleton />;
}
