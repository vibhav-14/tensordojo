import Link from "next/link";
import type { ProblemSummaryDto } from "@tensordojo/shared";
import { Badge, DifficultyBadge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CheckIcon } from "@/components/icons";
import { StarButton } from "@/components/engagement/star-button";

interface ProblemTableProps {
  items: ProblemSummaryDto[];
  /** Tag display names by slug; a tag missing here shows its slug. */
  tagNames: Map<string, string>;
  /** The signed-in user's id, null for a visitor, undefined while the session loads. */
  viewerId: string | null | undefined;
  /** Slugs the viewer has starred; undefined while they load (or for a visitor). */
  starredSlugs: ReadonlySet<string> | undefined;
  /** Called when the viewer toggles a row's star, with the new state. */
  onStarToggle?: (slug: string, starred: boolean) => void;
}

function starState(
  slug: string,
  viewerId: string | null | undefined,
  starredSlugs: ReadonlySet<string> | undefined,
): boolean | undefined {
  if (viewerId === null) return false;
  return starredSlugs?.has(slug);
}

function SolvedMark({ solved }: { solved: boolean }) {
  if (solved) {
    return (
      <span className="flex text-accepted">
        <CheckIcon strokeWidth={2.5} />
        <span className="sr-only">Solved</span>
      </span>
    );
  }
  return (
    <span className="flex">
      <span aria-hidden="true" className="size-3.5 rounded-full border border-border-strong" />
      <span className="sr-only">Not solved</span>
    </span>
  );
}

/** The problem list. Below the md breakpoint the topics column folds into the title cell. */
export function ProblemTable({
  items,
  tagNames,
  viewerId,
  starredSlugs,
  onStarToggle,
}: ProblemTableProps) {
  return (
    <Table>
      <caption className="sr-only">Problems</caption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-10 pr-0">
            <span className="sr-only">Status</span>
          </TableHead>
          <TableHead>Title</TableHead>
          <TableHead className="w-28">Difficulty</TableHead>
          <TableHead className="hidden md:table-cell">Topics</TableHead>
          <TableHead className="w-11 px-1">
            <span className="sr-only">Star</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => {
          const tags = item.tags.map((slug) => tagNames.get(slug) ?? slug);
          return (
            <TableRow key={item.slug}>
              <TableCell className="pr-0">
                <SolvedMark solved={item.solved} />
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/problems/${item.slug}`}
                    className="rounded-sm font-medium text-fg transition-colors hover:text-accent"
                  >
                    {item.title}
                  </Link>
                  {item.isPremium ? <Badge tone="accent">Pro</Badge> : null}
                </div>
                <p className="mt-1 text-xs text-fg-muted md:hidden">{tags.join(" · ")}</p>
              </TableCell>
              <TableCell>
                <DifficultyBadge difficulty={item.difficulty} />
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <ul className="flex flex-wrap gap-1.5" aria-label="Topics">
                  {tags.map((name) => (
                    <li key={name}>
                      <Badge>{name}</Badge>
                    </li>
                  ))}
                </ul>
              </TableCell>
              <TableCell className="px-1 py-1">
                <StarButton
                  problem={item}
                  starred={starState(item.slug, viewerId, starredSlugs)}
                  viewerId={viewerId}
                  onToggle={(starred) => onStarToggle?.(item.slug, starred)}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
