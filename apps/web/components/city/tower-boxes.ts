import type { IsoBox } from "@/components/art/iso-picture";
import type { TopicTower } from "./towers";

/** A tower that would pass this many floors gets more blocks per floor instead. */
const MAX_FLOORS = 9;
const PLATE_MARGIN = 0.3;

/** How many blocks along each side of a floor, for a tower of this many. */
export const towerSide = (total: number) => Math.max(2, Math.ceil(Math.sqrt(total / MAX_FLOORS)));

/**
 * A topic's problems as a stack of blocks, solved ones on top. Towers side by side are drawn
 * with the same `side`, so their heights compare. `dropLast` lets the top block fall into place.
 */
export function towerBoxes(
  tower: Pick<TopicTower, "color" | "total" | "solved">,
  side: number,
  signedIn: boolean,
  dropLast = false,
): IsoBox[] {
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
    if (covered) continue;
    boxes.push({
      at: [x, y, z],
      color: i < dark ? "var(--city-unlit)" : tower.color,
      drops: dropLast && i === tower.total - 1,
    });
  }
  return boxes;
}
