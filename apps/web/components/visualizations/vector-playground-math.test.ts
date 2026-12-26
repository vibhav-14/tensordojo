import { describe, expect, it } from "vitest";
import { add, angleDegrees, dot, norm, project, scale, subtract } from "./vector-playground-math";

describe("vector arithmetic", () => {
  // Catches: a component swapped or a sign lost in the coordinate-wise operations.
  it("adds, subtracts and scales coordinate by coordinate", () => {
    expect(add({ x: 1, y: 2 }, { x: 3, y: -5 })).toEqual({ x: 4, y: -3 });
    expect(subtract({ x: 1, y: 2 }, { x: 3, y: -5 })).toEqual({ x: -2, y: 7 });
    expect(scale(-2, { x: 1.5, y: -1 })).toEqual({ x: -3, y: 2 });
  });

  // Catches: a dot product that multiplies across (x1 y2) instead of matching components.
  it("takes the dot product of matching components", () => {
    expect(dot({ x: 1, y: 2 }, { x: 3, y: 4 })).toBe(11);
    expect(dot({ x: 2, y: 0 }, { x: 0, y: 5 })).toBe(0);
  });
});

describe("norm", () => {
  // Catches: one norm computed as another; (3, −4) separates all three.
  it.each([
    ["l1", 7],
    ["l2", 5],
    ["linf", 4],
  ] as const)("%s of (3, −4) is %d", (kind, expected) => {
    expect(norm({ x: 3, y: -4 }, kind)).toBe(expected);
  });

  // Catches: norms that disagree with the ordering every vector obeys, ∞ ≤ 2 ≤ 1.
  it.each([
    { x: 1, y: 1 },
    { x: -2.5, y: 0.3 },
    { x: 0, y: 3 },
  ])("orders the norms of %o", (v) => {
    expect(norm(v, "linf")).toBeLessThanOrEqual(norm(v, "l2"));
    expect(norm(v, "l2")).toBeLessThanOrEqual(norm(v, "l1"));
  });
});

describe("angleDegrees", () => {
  // Catches: radians shown as degrees, or the obtuse side measured as acute.
  it.each([
    [{ x: 1, y: 0 }, { x: 2, y: 0 }, 0],
    [{ x: 1, y: 0 }, { x: 0, y: 3 }, 90],
    [{ x: 1, y: 0 }, { x: -1, y: 0 }, 180],
    [{ x: 1, y: 0 }, { x: 1, y: 1 }, 45],
    [{ x: 1, y: 0 }, { x: -1, y: 1 }, 135],
  ])("between %o and %o is %d°", (u, v, expected) => {
    expect(angleDegrees(u, v)).toBeCloseTo(expected, 9);
  });

  // Catches: the dot product drifting from its geometric meaning |u| |v| cos θ.
  it("agrees with u·v = |u| |v| cos θ", () => {
    const u = { x: 1.3, y: -0.7 };
    const v = { x: 0.4, y: 2.2 };
    const theta = (angleDegrees(u, v)! * Math.PI) / 180;
    expect(norm(u, "l2") * norm(v, "l2") * Math.cos(theta)).toBeCloseTo(dot(u, v), 12);
  });

  // Catches: NaN for parallel vectors whose cosine rounds a hair past 1.
  it("stays finite for parallel vectors", () => {
    let roundedPastOne = 0;
    for (let k = 1; k <= 200; k++) {
      const u = { x: 0.1 * k, y: 0.3 };
      const v = { x: 0.3 * k, y: 0.9 };
      if (dot(u, v) / (norm(u, "l2") * norm(v, "l2")) > 1) roundedPastOne++;
      expect(angleDegrees(u, v)).toBeCloseTo(0, 5);
    }
    expect(roundedPastOne, "no pair needs the clamp, so this checks nothing").toBeGreaterThan(0);
  });

  // Catches: a short vector given an angle but no line to project onto, or the reverse.
  it("agrees with the projection on which vectors are zero", () => {
    const u = { x: 1, y: 2 };
    expect(angleDegrees(u, { x: 1e-5, y: 0 })).not.toBeNull();
    expect(project(u, { x: 1e-5, y: 0 })!.vector.x).toBeCloseTo(1, 9);
    expect(angleDegrees(u, { x: 1e-10, y: 0 })).toBeNull();
    expect(project(u, { x: 1e-10, y: 0 })).toBeNull();
  });

  // Catches: a made-up angle for the zero vector, which has no direction.
  it("is null when either vector is zero", () => {
    expect(angleDegrees({ x: 0, y: 0 }, { x: 1, y: 2 })).toBeNull();
    expect(angleDegrees({ x: 1, y: 2 }, { x: 0, y: 0 })).toBeNull();
  });
});

describe("project", () => {
  // Catches: projecting v onto u instead of u onto v, or dividing by |v| instead of |v|².
  it("drops u = (2, 3) onto the x direction as (2, 0)", () => {
    const p = project({ x: 2, y: 3 }, { x: 5, y: 0 })!;
    expect(p.vector).toEqual({ x: 2, y: 0 });
    expect(p.scalar).toBe(2);
    expect(p.residual).toEqual({ x: 0, y: 3 });
  });

  // Catches: a shadow that is not the closest point: the residual must be perpendicular to v.
  it.each([
    [
      { x: 1.2, y: -0.4 },
      { x: 0.5, y: 2 },
    ],
    [
      { x: -2, y: 1 },
      { x: 1, y: 1 },
    ],
  ])("leaves a residual perpendicular to v for %o onto %o", (u, v) => {
    const p = project(u, v)!;
    expect(dot(p.residual, v)).toBeCloseTo(0, 12);
    expect(add(p.vector, p.residual).x).toBeCloseTo(u.x, 12);
    expect(add(p.vector, p.residual).y).toBeCloseTo(u.y, 12);
  });

  // Catches: the signed length losing its sign when u points away from v.
  it("gives a negative scalar when u points away from v", () => {
    expect(project({ x: -3, y: 1 }, { x: 2, y: 0 })!.scalar).toBe(-3);
  });

  // Catches: a division by zero when there is no line to project onto.
  it("is null onto the zero vector", () => {
    expect(project({ x: 1, y: 1 }, { x: 0, y: 0 })).toBeNull();
  });
});
