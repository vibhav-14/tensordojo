"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { AlertIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/session";
import { useUrlSearch, useUrlSearchKnown } from "@/lib/url-search";
import { LeaderboardPagination } from "./leaderboard-pagination";
import { LeaderboardTable } from "./leaderboard-table";
import { leaderboardQuery } from "./queries";

// The API refuses pages past this; a hand-edited URL beyond it shows page 1.
const MAX_PAGE = 10_000;

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1;
}

/** One page of the live ranking (?page= in the URL), with the viewer's own row. */
export function Leaderboard() {
  const page = parsePage(useUrlSearch().get("page"));
  const pageKnown = useUrlSearchKnown();
  const { user, isLoading } = useSession();
  const ranking = useQuery({
    ...leaderboardQuery(page, user?.id ?? null),
    enabled: !isLoading && pageKnown,
  });
  // What "3 days ago" is counted from.
  const [now] = useState(() => new Date());

  if (!ranking.data) {
    if (!ranking.isError) {
      return (
        <div aria-busy="true">
          <span className="sr-only">Loading the ranking</span>
          <Skeleton className="h-96" />
        </div>
      );
    }
    return (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="The leaderboard did not load"
          description={ranking.error.message}
          action={
            <Button loading={ranking.isFetching} onClick={() => void ranking.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  const board = ranking.data;
  const pageCount = Math.ceil(board.total / board.pageSize);
  return (
    <>
      {user && user.username === null ? (
        <div className="flex flex-col items-start gap-3 rounded-xl bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-fg">
            You&apos;re not on the leaderboard yet: choose a username in Settings to join it.
          </p>
          <Button asChild size="sm">
            <Link href="/settings">Choose a username</Link>
          </Button>
        </div>
      ) : null}

      {/* The viewer's own row shows even on a page past the end. */}
      {board.items.length > 0 || board.viewer ? <LeaderboardTable board={board} now={now} /> : null}
      {board.items.length > 0 ? (
        <LeaderboardPagination page={page} pageCount={pageCount} />
      ) : (
        <EmptyState
          title={board.total === 0 ? "No one is ranked yet" : "This page is past the end"}
          description={
            board.total === 0
              ? "Solve a problem in a contest and choose a username to take the first spot."
              : `There are ${pageCount} pages of rankings.`
          }
          action={
            <Button asChild>
              <Link href={board.total === 0 ? "/compete" : "/leaderboard"}>
                {board.total === 0 ? "See the contests" : "Back to the top"}
              </Link>
            </Button>
          }
        />
      )}
    </>
  );
}
