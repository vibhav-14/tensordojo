import { IsoPicture, type IsoBox } from "@/components/art/iso-picture";

const UNLIT = "var(--city-unlit)";
/** Towers row by row: how high, how many blocks from the top are lit, and in which colour. */
const TOWERS = [
  [
    [5, 2, "#ffd34d"],
    [3, 0, UNLIT],
    [4, 1, "#c79bff"],
  ],
  [
    [2, 1, "#5fe0c0"],
    [3, 2, "#ff7d92"],
    [2, 0, UNLIT],
  ],
  [
    [3, 1, "#8ab4ff"],
    [1, 0, UNLIT],
    [3, 2, "#ff9d5c"],
  ],
] as const;
const GAP = 2;

const boxes: IsoBox[] = TOWERS.flatMap((row, z) =>
  row.flatMap(([height, lit, color], x): IsoBox[] => [
    {
      at: [x * GAP - 0.25, -0.2, z * GAP - 0.25],
      color: "var(--city-plate)",
      size: [1.44, 0.15, 1.44],
    },
    ...Array.from({ length: height }, (_, y): IsoBox => ({
      at: [x * GAP, y, z * GAP],
      color: y >= height - lit ? color : UNLIT,
    })),
  ]),
);

/** A corner of a block city, beside the sign-in form on wide screens. */
export function Skyline() {
  return (
    <div className="hidden place-items-center bg-ground p-10 lg:grid">
      <IsoPicture boxes={boxes} className="h-full max-h-[30rem] w-full" />
    </div>
  );
}
