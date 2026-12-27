"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { VerdictBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { submissionsQuery } from "./queries";
import { formatRelativeTime } from "./format";
import { VERDICTS, formatRuntime, needsDetailLabel } from "./verdicts";

const SKELETON_ROWS = [1, 2, 3] as const;

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <span className="sr-only">Loading submissions</span>
      {SKELETON_ROWS.map((row) => (
        <Skeleton key={row} className="h-9 w-full" />
      ))}
    </div>
  );
}

interface SubmissionsPanelProps {
  slug: string;
  /** Whose; null for a visitor, UNKNOWN_VIEWER when the API should decide. */
  viewer: string | null;
  sessionLoading: boolean;
  signInHref: string;
}

/** The signed-in user's latest submissions for this problem, newest first. */
export function SubmissionsPanel({
  slug,
  viewer,
  sessionLoading,
  signInHref,
}: SubmissionsPanelProps) {
  const submissions = useQuery(submissionsQuery(slug, viewer));

  if (sessionLoading) return <ListSkeleton />;
  if (viewer === null) {
    return (
      <EmptyState
        title="Sign in to see your submissions"
        description="Every graded attempt is kept on your account, with its verdict and runtime."
        action={
          <Link href={signInHref} className={buttonClasses("primary", "sm")}>
            Sign in
          </Link>
        }
      />
    );
  }
  if (submissions.isPending) return <ListSkeleton />;
  if (submissions.isError) {
    return (
      <div className="flex flex-col items-start gap-2 text-sm">
        <p className="text-fg-muted">We could not load your submissions just now.</p>
        <Button size="sm" variant="secondary" onClick={() => void submissions.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (submissions.data.length === 0) {
    return (
      <EmptyState
        title="No submissions yet"
        description="Submit a solution (Ctrl+Shift+Enter) to have it graded against every test, hidden ones included."
      />
    );
  }
  return (
    <ol aria-label="Your submissions" className="flex flex-col divide-y divide-border text-sm">
      {submissions.data.map((submission) => (
        <li key={submission.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <VerdictBadge verdict={VERDICTS[submission.verdict].badge} />
          {needsDetailLabel(submission.verdict) ? (
            <span className="font-medium">{VERDICTS[submission.verdict].label}</span>
          ) : null}
          <span className="text-fg-muted tabular-nums">
            {submission.passed} / {submission.total} passed
          </span>
          <span className="text-fg-muted tabular-nums">{formatRuntime(submission.runtimeMs)}</span>
          <time dateTime={submission.createdAt} className="ml-auto text-xs text-fg-subtle">
            {formatRelativeTime(submission.createdAt)}
          </time>
        </li>
      ))}
    </ol>
  );
}
