import Link from "next/link";
import type { ContestScoreboardDto, ScoreboardCellDto } from "@tensordojo/shared";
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
import { entrantName } from "./format";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What a cell says to a screen reader: the result in words, not the compact marks. */
function cellLabel(cell: ScoreboardCellDto): string {
  if (cell.solved) {
    return `Problem ${cell.label}: solved at minute ${cell.minutes} in ${plural(cell.attempts, "attempt", "attempts")}`;
  }
  if (cell.attempts === 0) return `Problem ${cell.label}: not attempted`;
  return `Problem ${cell.label}: not solved, ${plural(cell.attempts, "attempt", "attempts")}`;
}

/** ICPC style: "+" or "+2" (wrong tries) with the minute when solved, "-3" when not. */
function Cell({ cell }: { cell: ScoreboardCellDto }) {
  const wrong = cell.solved ? cell.attempts - 1 : cell.attempts;
  return (
    <TableCell
      className={cn(
        "px-2 text-center font-mono text-xs tabular-nums",
        cell.solved ? "bg-accepted/10 text-accepted" : wrong > 0 ? "text-danger" : "text-fg-subtle",
      )}
    >
      <span className="sr-only">{cellLabel(cell)}</span>
      <span aria-hidden="true" className="flex flex-col leading-tight">
        {cell.solved ? (
          <>
            <span className="font-semibold">+{wrong > 0 ? wrong : ""}</span>
            <span>{cell.minutes}</span>
          </>
        ) : wrong > 0 ? (
          <span>-{wrong}</span>
        ) : (
          <span>·</span>
        )}
      </span>
    </TableCell>
  );
}

/**
 * The live standings: rank, entrant, solved count, penalty minutes and one cell per problem.
 * `viewerUsername` highlights the viewer's own row when they have a username.
 */
export function ScoreboardTable({
  board,
  viewerUsername,
}: {
  board: ContestScoreboardDto;
  viewerUsername: string | null;
}) {
  return (
    <Table scrollLabel="Scoreboard, scrolls sideways">
      <caption className="sr-only">
        Scoreboard: rank, entrant, problems solved, penalty minutes and each problem&apos;s result
      </caption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-14">Rank</TableHead>
          <TableHead>Entrant</TableHead>
          <TableHead className="text-right">Solved</TableHead>
          <TableHead className="text-right">Penalty</TableHead>
          {board.labels.map((label) => (
            <TableHead key={label} className="w-12 px-2 text-center">
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {board.rows.map((row) => {
          const isViewer = viewerUsername !== null && row.username === viewerUsername;
          const name = entrantName(row.username, row.name);
          return (
            <TableRow
              key={`${row.rank}-${row.username ?? row.name}`}
              aria-current={isViewer ? "true" : undefined}
              className={cn(isViewer && "bg-accent-soft hover:bg-accent-soft")}
            >
              <TableCell className="font-mono text-fg-muted tabular-nums">#{row.rank}</TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-2">
                  {row.username ? (
                    <Link
                      href={`/profiles/${row.username}`}
                      className="rounded-sm font-medium break-all hover:text-accent hover:underline"
                    >
                      <bdi>{name}</bdi>
                    </Link>
                  ) : (
                    <bdi className="font-medium break-all">{name}</bdi>
                  )}
                  {isViewer ? <Badge tone="accent">You</Badge> : null}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.solved}</TableCell>
              <TableCell className="text-right text-fg-muted tabular-nums">{row.penalty}</TableCell>
              {row.cells.map((cell) => (
                <Cell key={cell.label} cell={cell} />
              ))}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
