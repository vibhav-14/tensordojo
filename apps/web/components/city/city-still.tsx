import { memo, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { PLATE, project, VIEW, type CityLayout, type CityView, type Point } from "./layout";
import type { Tower } from "./towers";

type Face = "top" | "left" | "right";

/** One visible face of an upright box, as an SVG path. */
function facePath(
  face: Face,
  [x, y, z]: Point,
  width: number,
  height: number,
  view: CityView,
): string {
  const [w, h] = [width / 2, height / 2];
  const corners: Record<Face, Point[]> = {
    top: [
      [x - w, y + h, z - w],
      [x + w, y + h, z - w],
      [x + w, y + h, z + w],
      [x - w, y + h, z + w],
    ],
    left: [
      [x - w, y + h, z + w],
      [x + w, y + h, z + w],
      [x + w, y - h, z + w],
      [x - w, y - h, z + w],
    ],
    right: [
      [x + w, y + h, z - w],
      [x + w, y + h, z + w],
      [x + w, y - h, z + w],
      [x + w, y - h, z - w],
    ],
  };
  const points = corners[face].map((corner) => {
    const [px, py] = project(corner, view);
    return `${px.toFixed(1)} ${py.toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

/**
 * The city as a flat drawing from the resting camera. It is in the server's HTML, so it shows
 * before the scene has loaded, and it stays when the 3-D scene cannot run or the visitor prefers less motion.
 */
export const CityStill = memo(function CityStill({
  towers,
  layout,
  raised,
  dim,
}: {
  towers: readonly Tower[];
  layout: CityLayout;
  /** The tower to lift, from the topic list. */
  raised: number | null;
  /** Whether unsolved blocks are dark: only for a signed-in learner. */
  dim: boolean;
}) {
  const backToFront = layout.towers
    .map(({ x, z }, index) => ({ index, x, z }))
    .sort((a, b) => a.x + a.z - (b.x + b.z) || a.x - b.x);
  return (
    <svg
      viewBox={`${-VIEW.width / 2} ${-VIEW.height / 2} ${VIEW.width} ${VIEW.height}`}
      className="city-still absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
      focusable="false"
    >
      {backToFront.map(({ index, x, z }) => {
        const own = layout.blocks.filter((placed) => placed.tower === index);
        const taken = new Set(own.map(({ cell }) => cell.join()));
        own.sort(
          (a, b) => a.cell[1] - b.cell[1] || a.cell[0] + a.cell[2] - (b.cell[0] + b.cell[2]),
        );
        const plate: Point = [x, -PLATE.height / 2 - 0.03, z];
        return (
          <g key={index} style={{ "--block": towers[index]!.color } as CSSProperties}>
            <g className="city-plate">
              {(["left", "right", "top"] as const).map((face) => (
                <path
                  key={face}
                  data-face={face}
                  d={facePath(face, plate, PLATE.size, PLATE.height, layout.view)}
                />
              ))}
            </g>
            <g className={cn("city-tower", raised === index && "is-raised")}>
              {own.map(({ block, center, cell: [column, floor, row] }) => {
                const hidden: Record<Face, boolean> = {
                  top: taken.has([column, floor + 1, row].join()),
                  left: taken.has([column, floor, row + 1].join()),
                  right: taken.has([column + 1, floor, row].join()),
                };
                const faces = (["left", "right", "top"] as const).filter((face) => !hidden[face]);
                return faces.map((face) => (
                  <path
                    key={`${block.slug}-${face}`}
                    data-face={face}
                    data-unlit={(dim && !block.solved) || undefined}
                    d={facePath(face, center, layout.size, layout.size, layout.view)}
                  />
                ));
              })}
            </g>
          </g>
        );
      })}
    </svg>
  );
});
