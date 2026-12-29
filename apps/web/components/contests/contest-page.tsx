"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ContestDetailDto, ContestProblemDto } from "@tensordojo/shared";
import { SessionError } from "@/components/auth/session-error";
import { AlertIcon, CheckIcon, ChevronLeftIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSession } from "@/lib/session";
import { ContestTimer } from "./contest-timer";
import { contestPhase, formatContestTime, formatLength } from "./format";
import { CONTESTS_PREFIX, contestQuery, scoreboardQuery } from "./queries";
import { RegisterButton } from "./register-button";
import { ScoreboardTable } from "./scoreboard-table";
import { useServerNow } from "./use-server-now";

const PAGE_CLASSES = "mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6";

const STATUS_TEXT: Record<ContestProblemDto["viewerStatus"], string> = {
  solved: "Solved",
  attempted: "Attempted",
  none: "Not attempted",
};

function ViewerMark({ status }: { status: ContestProblemDto["viewerStatus"] }) {
  if (status === "solved") {
    return (
      <span className="inline-flex items-center gap-1 text-accepted">
        <CheckIcon width={14} height={14} strokeWidth={2.75} />
        {STATUS_TEXT.solved}
      </span>
    );
  }
  return (
    <span className={status === "attempted" ? "text-danger" : "text-fg-subtle"}>
      {STATUS_TEXT[status]}
    </span>
  );
}

function ProblemsTable({ contest, signedIn }: { contest: ContestDetailDto; signedIn: boolean }) {
  return (
    <Table>
      <caption className="sr-only">Problems in contest order</caption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-12">#</TableHead>
          <TableHead>Problem</TableHead>
          <TableHead className="text-right">Solved by</TableHead>
          {signedIn ? <TableHead className="hidden sm:table-cell">You</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {contest.problems.map((p) => (
          <TableRow key={p.label}>
            <TableCell className="font-mono font-semibold">{p.label}</TableCell>
            <TableCell>
              <span className="flex flex-wrap items-center gap-2">
                {p.slug && p.title ? (
                  <Link
                    href={`/compete/${contest.slug}/${p.label}`}
                    className="rounded-sm font-medium hover:text-accent hover:underline"
                  >
                    {p.title}
                  </Link>
                ) : (
                  <span className="text-fg-muted">Revealed at the start</span>
                )}
                {p.points !== null ? <Badge>{p.points} pts</Badge> : null}
              </span>
              {/* Narrow screens fold the viewer's status in here. */}
              {signedIn ? (
                <span className="mt-1 block text-xs sm:hidden">
                  <ViewerMark status={p.viewerStatus} />
                </span>
              ) : null}
            </TableCell>
            <TableCell className="text-right tabular-nums">{p.solvedCount}</TableCell>
            {signedIn ? (
              <TableCell className="hidden text-sm sm:table-cell">
                <ViewerMark status={p.viewerStatus} />
              </TableCell>
            ) : null}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Scoreboard({ slug }: { slug: string }) {
  const board = useQuery(scoreboardQuery(slug));
  const { user } = useSession();
  if (board.data) {
    if (board.data.rows.length === 0) {
      return <p className="text-sm text-fg-muted">No one has submitted yet.</p>;
    }
    return <ScoreboardTable board={board.data} viewerUsername={user?.username ?? null} />;
  }
  if (board.isError) {
    return (
      <p role="alert" className="text-sm text-danger">
        The scoreboard did not load. It will try again shortly.
      </p>
    );
  }
  return <Skeleton className="h-32" />;
}

function ContestDetailSkeleton() {
  return (
    <div aria-busy="true" className={PAGE_CLASSES}>
      <span className="sr-only">Loading contest</span>
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-48" />
    </div>
  );
}

function ContestView({ contest, signedIn }: { contest: ContestDetailDto; signedIn: boolean }) {
  const queryClient = useQueryClient();
  const now = useServerNow(contest.serverTime);
  const phase = contestPhase(now, contest.startsAt, contest.endsAt);
  // When the clock crosses the start or the end, fetch again: the problems open at the start.
  const shownPhase = useRef(contest.status);
  useEffect(() => {
    if (phase === shownPhase.current) return;
    shownPhase.current = phase;
    void queryClient.invalidateQueries({ queryKey: CONTESTS_PREFIX });
  }, [phase, queryClient]);

  return (
    <div className={PAGE_CLASSES}>
      <nav aria-label="Breadcrumb">
        <Link
          href="/compete"
          className="inline-flex items-center gap-1 rounded-sm text-sm text-fg-muted hover:text-fg"
        >
          <ChevronLeftIcon width={14} height={14} />
          All contests
        </Link>
      </nav>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-3">
          <h1 className="text-4xl leading-none font-extrabold tracking-[-0.03em] text-balance [overflow-wrap:anywhere] sm:text-5xl">
            {contest.title}
          </h1>
          <p className="text-sm text-fg-muted">
            <time dateTime={contest.startsAt}>{formatContestTime(contest.startsAt)}</time>
            {" · "}
            {formatLength(contest.startsAt, contest.endsAt)}
            {" · "}
            ICPC{contest.rated ? ", rated" : ", unrated"}
            {" · "}
            {contest.registrantCount} registered
          </p>
          <ContestTimer now={now} startsAt={contest.startsAt} endsAt={contest.endsAt} />
        </div>
        <RegisterButton
          slug={contest.slug}
          title={contest.title}
          status={phase}
          registered={contest.registration !== null}
          signedIn={signedIn}
        />
      </header>
      <Markdown className="text-fg-muted">{contest.summaryMd}</Markdown>

      <section aria-labelledby="contest-problems" className="flex flex-col gap-3">
        <h2 id="contest-problems" className="text-2xl font-extrabold tracking-[-0.03em]">
          Problems
        </h2>
        {phase === "upcoming" ? (
          <p className="text-sm text-fg-muted">Problem statements open when the contest starts.</p>
        ) : null}
        <ProblemsTable contest={contest} signedIn={signedIn} />
      </section>

      <section aria-labelledby="contest-scoreboard" className="flex flex-col gap-3">
        <h2 id="contest-scoreboard" className="text-2xl font-extrabold tracking-[-0.03em]">
          Scoreboard
        </h2>
        <p className="text-sm text-fg-muted">
          Ranked by problems solved, then penalty: minutes to each accepted answer plus 20 for every
          wrong try before it. Compile errors are free. Updates every 20 seconds.
        </p>
        <Scoreboard slug={contest.slug} />
      </section>
    </div>
  );
}

/** One contest: timer, registration, problems and the live scoreboard. */
export function ContestPage({ slug }: { slug: string }) {
  const { viewerId, isError: sessionFailed } = useSession();
  const query = useQuery({
    ...contestQuery(slug, viewerId ?? null),
    enabled: viewerId !== undefined,
    placeholderData: keepPreviousData,
  });
  if (sessionFailed && viewerId === undefined) {
    return (
      <div className={PAGE_CLASSES}>
        <SessionError />
      </div>
    );
  }
  if (query.data) return <ContestView contest={query.data} signedIn={Boolean(viewerId)} />;
  if (!query.isError) return <ContestDetailSkeleton />;
  return (
    <div className={PAGE_CLASSES}>
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="This contest did not load"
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
