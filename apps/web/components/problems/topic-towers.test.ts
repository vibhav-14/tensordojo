import { describe, expect, it } from "vitest";
import type { TopicTower } from "@/components/city/towers";
import { towerBoxes } from "./topic-towers";

const tower = (total: number, solved: number): TopicTower => ({
  tag: "metrics",
  name: "Metrics",
  color: "#ffd34d",
  total,
  solved,
});
/** Without the plate it stands on. */
const blocks = (total: number, solved: number, side: number, signedIn: boolean) =>
  towerBoxes(tower(total, solved), side, signedIn).slice(1);
const lit = (boxes: ReturnType<typeof blocks>) => boxes.filter((box) => box.color === "#ffd34d");

describe("towerBoxes", () => {
  // Catches: a visitor shown a dark tower, or progress that is not theirs.
  it("shows a visitor every block in colour", () => {
    const boxes = blocks(8, 3, 2, false);
    expect(lit(boxes)).toHaveLength(boxes.length);
  });

  // Catches: a learner's solved problems lost at the bottom of a tower, or miscounted.
  it("lights a learner's solved blocks from the top", () => {
    const boxes = blocks(8, 3, 2, true);
    expect(lit(boxes)).toHaveLength(3);
    expect(lit(boxes).every((box) => box.at[1] === 1)).toBe(true);
    expect(lit(blocks(8, 0, 2, true))).toHaveLength(0);
  });

  // Catches: holes in a tower once the catalogue is big enough to leave out buried blocks.
  it("leaves out only blocks that others cover", () => {
    const drawn = new Set(blocks(100, 0, 4, false).map((box) => box.at.join()));
    for (let i = 0; i < 100; i++) {
      const [x, y, z] = [i % 4, Math.floor(i / 16), Math.floor(i / 4) % 4];
      const onSurface = x === 3 || z === 3 || i + 16 >= 100;
      expect(drawn.has([x, y, z].join())).toBe(onSurface);
    }
  });
});
