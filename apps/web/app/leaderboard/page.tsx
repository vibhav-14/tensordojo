import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { PageHeader } from "@/components/layout/page-header";
import { LeaderboardPagination } from "@/components/profile/leaderboard-pagination";
import { LeaderboardTable } from "@/components/profile/leaderboard-table";
import { fetchLeaderboard } from "@/components/profile/queries";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { fetchSessionUser } from "@/lib/session-shared";

export const metadata: Metadata = {
  title: "Leaderboard",
  description:
    "TensorDojo learners ranked by the problems they have solved, as checked on our server.",
};

// The API refuses pages past this; a hand-edited URL beyond it shows page 1.
const MAX_PAGE = 10_000;

function parsePage(value: string | string[] | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1;
}

/**
 * Rendered on the server with the visitor's cookie, so a signed-in viewer sees their own row
 * on first paint. Pages are plain URLs (?page=), so they can be shared and bookmarked.
 */
export default async function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  const page = parsePage((await searchParams).page);
  const cookie = (await headers()).get("cookie") ?? undefined;
  const [board, viewer] = await Promise.all([
    fetchLeaderboard(page, { cookie }),
    // Only used for the "choose a username" prompt, so a failed lookup just hides it.
    fetchSessionUser({ cookie }).catch(() => null),
  ]);
  const pageCount = Math.ceil(board.total / board.pageSize);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10 sm:px-6">
      <PageHeader title="Leaderboard">
        Ranked by problems solved and checked on our server, as every contest submission is.
        Practice runs in your own browser, so those solves count on your profile but not here. When
        two people have solved the same number, whoever got there first ranks higher; people level
        on both share a rank.
      </PageHeader>

      {viewer && viewer.username === null ? (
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
      {board.items.length > 0 || board.viewer ? (
        <LeaderboardTable board={board} now={new Date()} />
      ) : null}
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
    </div>
  );
}
