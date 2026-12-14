"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ContestDetailDto, ProgrammingLanguage } from "@tensordojo/shared";
import { ChevronLeftIcon } from "@/components/icons";
import { Workspace } from "@/components/workspace/workspace";
import { useViewerId } from "@/lib/use-viewer-id";
import { ContestTimer } from "./contest-timer";
import { contestPhase } from "./format";
import { CONTESTS_PREFIX, contestQuery, submitContestCode } from "./queries";
import { useServerNow } from "./use-server-now";

/** Why Submit is off for this viewer at this moment, or null when it is on. */
export function submitBlockedReason(
  phase: ReturnType<typeof contestPhase>,
  registered: boolean,
): string | null {
  if (phase === "upcoming") return "The contest has not started yet.";
  if (phase === "ended") return "The contest has ended; submissions are closed.";
  return registered ? null : "Register for the contest to submit.";
}

function ContestBar({
  contest,
  label,
  now,
  blockedReason,
}: {
  contest: ContestDetailDto;
  label: string;
  now: number;
  blockedReason: string | null;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-surface px-3 py-2 text-sm">
      <Link
        href={`/compete/${contest.slug}`}
        className="inline-flex min-w-0 items-center gap-1 rounded-sm font-medium hover:text-accent"
      >
        <ChevronLeftIcon width={14} height={14} />
        <span className="truncate">{contest.title}</span>
        <span className="font-mono text-fg-muted">· {label}</span>
      </Link>
      <ContestTimer now={now} startsAt={contest.startsAt} endsAt={contest.endsAt} />
      {blockedReason ? (
        <p className="text-fg-muted sm:ml-auto">
          {blockedReason}{" "}
          {blockedReason.startsWith("Register") ? (
            <Link href={`/compete/${contest.slug}`} className="text-accent underline">
              Go to the contest page
            </Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A contest problem in the normal workspace: Submit goes to the contest's endpoint and is off
 * outside the window (the API refuses it then too). Before the start there is no problem yet,
 * so the page shows the countdown and reloads itself when the contest opens.
 */
export function ContestSolve({
  slug,
  label,
  serverViewerId,
}: {
  slug: string;
  label: string;
  serverViewerId: string | null;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const viewerId = useViewerId(serverViewerId);
  const { data: contest } = useQuery({
    ...contestQuery(slug, viewerId),
    placeholderData: keepPreviousData,
  });
  const now = useServerNow(contest?.serverTime ?? new Date(0).toISOString());
  const phase = contest ? contestPhase(now, contest.startsAt, contest.endsAt) : "upcoming";
  const problemSlug = contest?.problems.find((p) => p.label === label)?.slug ?? null;

  // Crossing the start or the end: refetch, and once the problem opens render it server-side.
  const shownPhase = useRef(phase);
  useEffect(() => {
    if (!contest || phase === shownPhase.current) return;
    shownPhase.current = phase;
    void queryClient.invalidateQueries({ queryKey: CONTESTS_PREFIX });
    if (phase === "running") router.refresh();
  }, [contest, phase, queryClient, router]);

  const submit = useCallback(
    async (code: string, language?: ProgrammingLanguage) => {
      const result = await submitContestCode(slug, label, code, language);
      void queryClient.invalidateQueries({ queryKey: CONTESTS_PREFIX });
      return result;
    },
    [label, queryClient, slug],
  );

  if (!contest) return null;
  const blockedReason = submitBlockedReason(phase, contest.registration !== null);
  const bar = (
    <ContestBar contest={contest} label={label} now={now} blockedReason={blockedReason} />
  );
  if (!problemSlug) {
    return (
      <div className="flex flex-1 flex-col">
        {bar}
        <p className="mx-auto max-w-md p-10 text-center text-fg-muted">
          This problem opens when the contest starts. The page will load it then.
        </p>
      </div>
    );
  }
  return (
    <Workspace
      key={problemSlug}
      slug={problemSlug}
      banner={bar}
      submitTarget={{ submit, blockedReason }}
    />
  );
}
