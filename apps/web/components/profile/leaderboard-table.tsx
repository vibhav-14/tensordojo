import type { LeaderboardDto, LeaderboardEntryDto } from "@tensordojo/shared";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/cn";
import { displayName, relativeTime } from "./format";

function EntryRow({
  entry,
  isViewer,
  now,
}: {
  entry: LeaderboardEntryDto;
  isViewer: boolean;
  now: Date;
}) {
  const lastSolved = (
    <time dateTime={entry.lastSolvedAt}>{relativeTime(entry.lastSolvedAt, now)}</time>
  );
  return (
    <TableRow
      aria-current={isViewer ? "true" : undefined}
      className={cn(isViewer && "bg-accent-soft hover:bg-accent-soft")}
    >
      <TableCell className="w-16 font-mono text-fg-muted tabular-nums">#{entry.rank}</TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={`/profiles/${entry.username}`}
            className="group inline-flex min-w-0 flex-wrap items-baseline gap-x-2 rounded-sm"
          >
            <bdi className="line-clamp-2 max-w-[24ch] font-medium [overflow-wrap:anywhere] text-fg group-hover:text-accent group-hover:underline group-hover:underline-offset-4">
              {displayName(entry.name, entry.username)}
            </bdi>
            <span className="font-mono text-sm break-all text-fg-muted">@{entry.username}</span>
          </Link>
          {isViewer ? <Badge tone="accent">You</Badge> : null}
        </div>
        {/* Narrow screens fold the last-solved column in here. */}
        <p className="mt-1 text-xs text-fg-muted sm:hidden">Last solved {lastSolved}</p>
      </TableCell>
      <TableCell className="text-right tabular-nums">{entry.solved}</TableCell>
      <TableCell className="hidden text-right whitespace-nowrap text-fg-muted sm:table-cell">
        {lastSolved}
      </TableCell>
    </TableRow>
  );
}

/**
 * One page of the leaderboard. The viewer's row is highlighted where it falls; when it is on
 * another page it is pinned above this page's rows, so people always see where they stand.
 */
export function LeaderboardTable({ board, now }: { board: LeaderboardDto; now: Date }) {
  const viewer = board.viewer;
  const viewerOnPage = viewer !== null && board.items.some((e) => e.username === viewer.username);
  return (
    <Table>
      <caption className="sr-only">
        Leaderboard, page {board.page}: rank, name, problems solved and last solve
      </caption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Rank</TableHead>
          <TableHead>Name</TableHead>
          <TableHead className="text-right">Solved</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Last solved</TableHead>
        </TableRow>
      </TableHeader>
      {viewer && !viewerOnPage ? (
        <TableBody className="border-b-2 border-border-strong">
          <EntryRow entry={viewer} isViewer now={now} />
        </TableBody>
      ) : null}
      <TableBody>
        {board.items.map((entry) => (
          <EntryRow
            key={entry.username}
            entry={entry}
            isViewer={entry.username === viewer?.username}
            now={now}
          />
        ))}
      </TableBody>
    </Table>
  );
}
