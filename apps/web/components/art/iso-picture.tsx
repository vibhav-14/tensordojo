import { cn } from "@/lib/cn";

/** A box in an isometric picture: position, colour and size, in blocks. */
export interface IsoBox {
  at: readonly [x: number, y: number, z: number];
  color: string;
  size?: readonly [x: number, y: number, z: number];
  /** Falls into place when the picture appears. For a box with nothing above it. */
  drops?: boolean;
}

type Flat = readonly [number, number];

/** Pixels per block. */
const UNIT = 20;
const DEFAULT_SIZE = [0.94, 0.94, 0.94] as const;
/** Boxes thinner than this lie on the ground, under everything else. */
const FLAT_HEIGHT = 0.2;

const flatten = (x: number, y: number, z: number): Flat => [
  (x - z) * UNIT * Math.cos(Math.PI / 6),
  (x + z) * UNIT * 0.5 - y * UNIT,
];

/** A decorative isometric drawing, cropped to its boxes. */
export function IsoPicture({ boxes, className }: { boxes: readonly IsoBox[]; className?: string }) {
  const depth = ({ at: [x, y, z] }: IsoBox) => x + z + y * 0.01;
  const isFlat = ({ size = DEFAULT_SIZE }: IsoBox) => size[1] < FLAT_HEIGHT;
  const faces = [...boxes]
    .sort((a, b) => Number(isFlat(b)) - Number(isFlat(a)) || depth(a) - depth(b))
    .flatMap(({ at: [x, y, z], color, size: [w, h, d] = DEFAULT_SIZE, drops }) => {
      const [X, Y, Z] = [x + w, y + h, z + d];
      return [
        {
          drops,
          fill: color,
          points: [flatten(x, Y, z), flatten(X, Y, z), flatten(X, Y, Z), flatten(x, Y, Z)],
        },
        {
          drops,
          fill: `color-mix(in srgb, ${color} 58%, #1a1650)`,
          points: [flatten(x, Y, Z), flatten(X, Y, Z), flatten(X, y, Z), flatten(x, y, Z)],
        },
        {
          drops,
          fill: `color-mix(in srgb, ${color} 76%, #1a1650)`,
          points: [flatten(X, Y, z), flatten(X, Y, Z), flatten(X, y, Z), flatten(X, y, z)],
        },
      ];
    });
  const xs = faces.flatMap(({ points }) => points.map(([px]) => px));
  const ys = faces.flatMap(({ points }) => points.map(([, py]) => py));
  const [left, top] = [Math.min(...xs) - 1, Math.min(...ys) - 1];
  const viewBox = [left, top, Math.max(...xs) - left + 1, Math.max(...ys) - top + 1];
  return (
    <svg
      viewBox={viewBox.map((n) => n.toFixed(1)).join(" ")}
      className={cn("block", className)}
      aria-hidden="true"
      focusable="false"
    >
      {faces.map(({ fill, points, drops }, i) => (
        <path
          key={i}
          className={drops ? "iso-drop" : undefined}
          d={`M${points.map((point) => point.map((n) => n.toFixed(1)).join(" ")).join("L")}Z`}
          style={{ fill, stroke: fill }}
          strokeWidth={0.6}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
