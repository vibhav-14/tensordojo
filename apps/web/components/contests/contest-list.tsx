"use client";

import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ContestSummaryDto } from "@tensordojo/shared";
import { AlertIcon, ChevronRightIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewerId } from "@/lib/use-viewer-id";
import { ContestTimer } from "./contest-timer";
import { formatContestTime, formatLength } from "./format";
import { contestsQuery } from "./queries";
import { RegisterButton } from "./register-button";
import { useServerNow } from "./use-server-now";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function ContestCard({
  contest,
  now,
  signedIn,
}: {
  contest: ContestSummaryDto;
  now: number;
  signedIn: boolean;
}) {
  const titleId = `contest-${contest.slug}`;
  return (
    <li>
      <article
        aria-labelledby={titleId}
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5 shadow-sm transition-colors hover:border-border-strong sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={titleId} className="text-lg font-semibold tracking-tight text-balance">
              <Link
                href={`/compete/${contest.slug}`}
                className="group inline-flex items-center gap-1 rounded-sm hover:text-accent"
              >
                {contest.title}
                <ChevronRightIcon className="text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
              </Link>
            </h3>
            <Badge>ICPC</Badge>
            {contest.rated ? <Badge tone="accent">Rated</Badge> : <Badge>Unrated</Badge>}
          </div>
          <p className="text-sm text-fg-muted">
            <time dateTime={contest.startsAt}>{formatContestTime(contest.startsAt)}</time>
            {" · "}
            {formatLength(contest.startsAt, contest.endsAt)}
            {" · "}
            {plural(contest.problemCount, "problem", "problems")}
            {" · "}
            {plural(contest.registrantCount, "entrant", "entrants")}
          </p>
          <ContestTimer
            now={now}
            startsAt={contest.startsAt}
            endsAt={contest.endsAt}
            className="text-sm"
          />
        </div>
        <RegisterButton
          slug={contest.slug}
          title={contest.title}
          status={contest.status}
          registered={contest.registered}
          signedIn={signedIn}
          size="sm"
        />
      </article>
    </li>
  );
}

function Section({
  title,
  contests,
  empty,
  now,
  signedIn,
}: {
  title: string;
  contests: ContestSummaryDto[];
  empty: string;
  now: number;
  signedIn: boolean;
}) {
  const headingId = `contests-${title.toLowerCase()}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-xl font-semibold tracking-tight">
        {title}
      </h2>
      {contests.length === 0 ? (
        <p className="text-sm text-fg-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {contests.map((contest) => (
            <ContestCard key={contest.slug} contest={contest} now={now} signedIn={signedIn} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ContestListSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Loading contests</span>
      {[0, 1].map((key) => (
        <Skeleton key={key} className="h-28" />
      ))}
    </div>
  );
}

function Sections({
  list,
  signedIn,
}: {
  list: NonNullable<ReturnType<typeof useContests>["data"]>;
  signedIn: boolean;
}) {
  const now = useServerNow(list.serverTime);
  return (
    <div className="flex flex-col gap-10">
      <Section
        title="Running"
        contests={list.running}
        empty="No contest is running right now."
        now={now}
        signedIn={signedIn}
      />
      <Section
        title="Upcoming"
        contests={list.upcoming}
        empty="No contests are scheduled yet. Check back soon."
        now={now}
        signedIn={signedIn}
      />
      <Section
        title="Past"
        contests={list.past}
        empty="No contests have finished yet."
        now={now}
        signedIn={signedIn}
      />
    </div>
  );
}

function useContests(viewerId: string | null) {
  // Keeps the last copy on screen while another viewer's loads (after sign-in, say).
  return useQuery({ ...contestsQuery(viewerId), placeholderData: keepPreviousData });
}

/** Running, upcoming and past contests, with countdowns on the server's clock. */
export function ContestList({ serverViewerId }: { serverViewerId: string | null }) {
  const viewerId = useViewerId(serverViewerId);
  const contests = useContests(viewerId);
  if (contests.data) return <Sections list={contests.data} signedIn={viewerId !== null} />;
  if (!contests.isError) return <ContestListSkeleton />;
  return (
    <div role="alert">
      <EmptyState
        icon={<AlertIcon width={28} height={28} />}
        title="Contests did not load"
        description={contests.error.message}
        action={
          <Button loading={contests.isFetching} onClick={() => void contests.refetch()}>
            Try again
          </Button>
        }
      />
    </div>
  );
}
