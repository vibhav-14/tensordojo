"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { IsoPicture, type IsoBox } from "@/components/art/iso-picture";
import { topicTowersQuery, type TopicTower } from "@/components/city/towers";
import { cn } from "@/lib/cn";
import { useSession } from "@/lib/session";
import { useViewerId } from "@/lib/use-viewer-id";
import { TOWERS_HEIGHT } from "./catalogue-skeleton";
import { useCatalogueFilters } from "./use-catalogue-filters";

/** A tower that would pass this many floors gets more blocks per floor instead. */
const MAX_FLOORS = 9;
const PLATE_MARGIN = 0.3;

/**
 * A topic's problems as a stack of blocks, solved ones on top. Every tower of a row is drawn
 * with the same `side`, so their heights compare.
 */
export function towerBoxes(tower: TopicTower, side: number, signedIn: boolean): IsoBox[] {
  const edge = side + 2 * PLATE_MARGIN;
  const boxes: IsoBox[] = [
    {
      at: [-PLATE_MARGIN, -0.25, -PLATE_MARGIN],
      color: "var(--city-plate)",
      size: [edge, 0.19, edge],
    },
  ];
  const dark = signedIn ? tower.total - tower.solved : 0;
  for (let i = 0; i < tower.total; i++) {
    const [x, y, z] = [i % side, Math.floor(i / side ** 2), Math.floor(i / side) % side];
    const covered = i + side ** 2 < tower.total && x < side - 1 && z < side - 1;
    if (!covered)
      boxes.push({ at: [x, y, z], color: i < dark ? "var(--city-unlit)" : tower.color });
  }
  return boxes;
}

/**
 * The biggest topics as towers that filter the list below. They are links to the filtered list,
 * so they work before the page's scripts have loaded; the filter bar's topic menu has the other topics.
 */
export function TopicTowers({ serverViewerId }: { serverViewerId: string | null | undefined }) {
  const viewerId = useViewerId(serverViewerId);
  const signedIn = Boolean(viewerId);
  const { filters, hrefFor, changeFilters } = useCatalogueFilters();
  const session = useSession();
  const { data: towers = [], isPending } = useQuery({
    ...topicTowersQuery(viewerId ?? null),
    enabled: viewerId !== undefined,
  });
  // Keep the room while an answer is still to come, so the list does not jump up and down.
  const waiting = isPending && !(viewerId === undefined && session.isError);
  if (waiting) return <div className={TOWERS_HEIGHT} />;
  if (towers.length === 0) return null;
  const tallest = Math.max(...towers.map((tower) => tower.total));
  const side = Math.max(2, Math.ceil(Math.sqrt(tallest / MAX_FLOORS)));

  return (
    <nav aria-label="Biggest topics">
      {/* On a phone the row scrolls by itself: the padding keeps focus rings from being cut off,
          and `relative` keeps the screen-reader words from widening the page. All towers share two
          rows, so a name on two lines does not lift its tower off the ground. */}
      <ul className="relative -mx-4 grid auto-cols-[7rem] grid-flow-col grid-rows-[auto_auto] gap-x-2 gap-y-3 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:auto-cols-fr lg:overflow-visible lg:px-0">
        {towers.map((tower) => {
          const current = filters.tag === tower.tag;
          // Choosing the current tower again shows every topic.
          const tag = current ? undefined : tower.tag;
          return (
            <li key={tower.tag} className="row-span-2 grid grid-rows-subgrid">
              <Link
                href={hrefFor({ ...filters, tag, page: 1 })}
                prefetch={false}
                aria-current={current || undefined}
                // Not called for a click that opens a new tab or window.
                onNavigate={(event) => {
                  event.preventDefault();
                  changeFilters({ tag });
                }}
                className={cn(
                  "group row-span-2 grid grid-rows-subgrid justify-items-center rounded-lg border-2 px-2 pt-3 pb-3 text-center transition-colors",
                  current ? "border-accent bg-surface-2" : "border-transparent hover:bg-surface",
                )}
              >
                <IsoPicture
                  boxes={towerBoxes(tower, side, signedIn)}
                  className="w-14 self-end transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transition-none"
                />
                <span className="text-sm leading-tight font-semibold text-fg">
                  {tower.name}
                  <span className="mt-1 block font-normal text-fg-muted tabular-nums">
                    {signedIn ? `${tower.solved} / ${tower.total}` : tower.total}
                    <span className="sr-only">{signedIn ? " solved" : " problems"}</span>
                  </span>
                  {current ? (
                    <span className="sr-only">, choose again to show every topic</span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
