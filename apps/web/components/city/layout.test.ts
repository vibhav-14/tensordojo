import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CAMERA, LABEL_HEIGHT, layoutCity, project, VIEW } from "./layout";
import type { Tower } from "./towers";

const city = (...heights: number[]) =>
  layoutCity(
    heights.map((count, t): Tower => {
      const blocks = Array.from({ length: count }, (_, i) => ({
        slug: `${t}-${i}`,
        title: "",
        difficulty: "easy" as const,
        solved: false,
      }));
      return { tag: `${t}`, name: `${t}`, color: "#ffffff", total: count, solved: 0, blocks };
    }),
  );

const CITIES = {
  "one block": city(1),
  "today's catalogue": city(17, 4, 8, 9, 7, 10, 9, 9, 9),
  "the planned catalogue": city(160, 80, 60, 50, 40, 40, 30, 20, 21),
};

describe("layoutCity", () => {
  // Catches: the city growing out of the picture as problems are added, or a label cut off.
  it.each(Object.entries(CITIES))("keeps all of %s in the picture", (_, layout) => {
    const points = [
      ...layout.blocks.map(({ center }) => center),
      ...layout.towers.map(({ x, z, top }) => [x, top + LABEL_HEIGHT, z] as const),
    ];
    for (const point of points) {
      const [x, y] = project(point, layout.view);
      expect(Math.abs(x)).toBeLessThan(VIEW.width / 2);
      expect(Math.abs(y)).toBeLessThan(VIEW.height / 2);
    }
  });

  // Catches: blocks sharing a place once a floor holds more than four.
  it.each(Object.entries(CITIES))("gives every block of %s its own place", (_, layout) => {
    const centers = new Set(
      layout.blocks.map(({ center }) => center.map((n) => n.toFixed(3)).join()),
    );
    expect(centers.size).toBe(layout.blocks.length);
  });

  // Catches: the picture jumping when the 3-D scene takes over from the still drawing, because
  // the two disagree about where the resting camera stands.
  it("projects as the 3-D camera does", () => {
    const { view } = CITIES["today's catalogue"];
    const camera = new PerspectiveCamera(CAMERA.fov, VIEW.width / VIEW.height, 1, 200);
    camera.position.set(
      Math.sin(CAMERA.yaw) * Math.cos(CAMERA.pitch) * view.distance,
      Math.sin(CAMERA.pitch) * view.distance + view.target,
      Math.cos(CAMERA.yaw) * Math.cos(CAMERA.pitch) * view.distance,
    );
    camera.lookAt(0, view.target, 0);
    camera.updateMatrixWorld();
    for (const point of [
      [0, 0, 0],
      [4, 1, -3],
      [-2, 5, 4],
    ] as const) {
      const seen = new Vector3(...point).project(camera);
      const [x, y] = project(point, view);
      expect(x).toBeCloseTo((seen.x * VIEW.width) / 2, 6);
      expect(y).toBeCloseTo((-seen.y * VIEW.height) / 2, 6);
    }
  });
});
