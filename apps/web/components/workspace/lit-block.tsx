import { useQuery } from "@tanstack/react-query";
import { IsoPicture } from "@/components/art/iso-picture";
import { towerBoxes, towerSide } from "@/components/city/tower-boxes";
import { OTHER_COLOR, topicTowersQuery, towerFor } from "@/components/city/towers";

/** The problem as a block of the viewer's city: which topics it has, and whose city it is. */
export interface CityPlace {
  tags: readonly string[];
  viewerId: string;
}

/**
 * The tower a solved problem stands in, with its count. On a first solve the block falls into
 * place. A problem of a smaller topic, or a count that did not load, gets the block alone.
 */
export function LitBlock({ tags, viewerId, firstSolve }: CityPlace & { firstSolve: boolean }) {
  // A count from before this solve would be one short: wait for the fresh one.
  const { data, isSuccess, isFetchedAfterMount } = useQuery(topicTowersQuery(viewerId));
  const tower = isSuccess ? towerFor(data, tags) : undefined;
  const { color, total, solved } = tower ?? { color: OTHER_COLOR, total: 1, solved: 1 };
  return (
    <div className="flex h-32 w-28 shrink-0 flex-col items-center gap-1.5 text-center">
      {isFetchedAfterMount ? (
        <>
          <IsoPicture
            boxes={towerBoxes(
              { color, total, solved },
              tower ? towerSide(total) : 1,
              true,
              firstSolve,
            )}
            className="min-h-0 w-full flex-1 overflow-visible"
          />
          {tower ? (
            <p className="text-xs leading-tight font-semibold text-fg">
              {tower.name}
              <span className="block font-normal text-fg-muted tabular-nums">
                {solved} / {total} lit
              </span>
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
