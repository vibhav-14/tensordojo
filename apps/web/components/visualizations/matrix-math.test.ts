import { describe, expect, it } from "vitest";
import { apply, determinant, eigen, orientation, snap, type Matrix, type Vec } from "./matrix-math";

const m = (a: number, b: number, c: number, d: number): Matrix => ({ a, b, c, d });

/** m v = lambda v, the defining property, checked numerically. */
function expectEigenpair(matrix: Matrix, value: number, vector: Vec) {
  const image = apply(matrix, vector);
  expect(image.x).toBeCloseTo(value * vector.x, 9);
  expect(image.y).toBeCloseTo(value * vector.y, 9);
  expect(Math.hypot(vector.x, vector.y)).toBeCloseTo(1, 9);
}

describe("2x2 matrix", () => {
  // Catches: rows and columns swapped, which would send i-hat to (a, b) instead of (a, c).
  it("sends the basis vectors to its columns", () => {
    expect(apply(m(1, 2, 3, 4), { x: 1, y: 0 })).toEqual({ x: 1, y: 3 });
    expect(apply(m(1, 2, 3, 4), { x: 0, y: 1 })).toEqual({ x: 2, y: 4 });
  });

  // Catches: a determinant with the wrong sign, which would hide a flip of orientation.
  it.each([
    [m(1, 0, 0, 1), 1],
    [m(2, 0, 0, 3), 6],
    [m(0, 1, 1, 0), -1],
    [m(1, 2, 2, 4), 0],
  ])("det %o is %d", (matrix, det) => {
    expect(determinant(matrix)).toBe(det);
  });

  // Catches: eigenvalues in the wrong order, or vectors that are not eigenvectors at all.
  it("finds two real eigenpairs, larger eigenvalue first", () => {
    const matrix = m(2, 1, 1, 2);
    const result = eigen(matrix);
    expect(result.kind).toBe("real");
    if (result.kind !== "real") return;
    expect(result.pairs.map((p) => p.value)).toEqual([3, 1]);
    for (const { value, vector } of result.pairs) expectEigenpair(matrix, value, vector);
  });

  // Catches: a diagonal matrix (b = c = 0) dividing by zero when building its eigenvectors.
  it("handles a diagonal matrix", () => {
    const matrix = m(3, 0, 0, -1);
    const result = eigen(matrix);
    if (result.kind !== "real") throw new Error(`expected real, got ${result.kind}`);
    for (const { value, vector } of result.pairs) expectEigenpair(matrix, value, vector);
    expect(result.pairs.map((p) => p.value)).toEqual([3, -1]);
  });

  // Catches: a shear reported with two directions, or with none.
  it("gives a shear a single eigen-direction", () => {
    const matrix = m(1, 1, 0, 1);
    const result = eigen(matrix);
    if (result.kind !== "real") throw new Error(`expected real, got ${result.kind}`);
    expect(result.pairs).toHaveLength(1);
    expectEigenpair(matrix, 1, result.pairs[0]!.vector);
    // Pointing right, so the lab reads "(1.00, 0.00)" rather than "(−1.00, 0.00)".
    expect(result.pairs[0]!.vector).toEqual({ x: 1, y: 0 });
  });

  // Catches: a rotation claimed to keep a real direction.
  it("reports a rotation's eigenvalues as complex", () => {
    expect(eigen(m(0, -1, 1, 0))).toEqual({ kind: "complex", re: 0, im: 1 });
  });

  it("reports a multiple of the identity as keeping every direction", () => {
    expect(eigen(m(2, 0, 0, 2))).toEqual({ kind: "scalar", value: 2 });
  });

  // Catches: float noise in the editor (0.30000000000000004) or a "-0" shown to the reader.
  it("snaps to the editing grid without noise", () => {
    expect(snap(0.1 + 0.2, 0.1)).toBe(0.3);
    expect(snap(-0.04, 0.1)).toBe(0);
    expect(Object.is(snap(-0.04, 0.1), -0)).toBe(false);
    expect(snap(1.26, 0.1)).toBe(1.3);
  });
});

describe("eigen with small entries", () => {
  // Catches: a symmetric matrix called defective or complex, which it cannot be, because its
  // eigenvalues are closer together than a fixed tolerance.
  it.each([1e-5, 1e-7, -1e-5])("gives an off-diagonal of %d two directions", (b) => {
    const e = eigen(m(1, b, b, 1));
    expect(e.kind === "real" && e.pairs.length).toBe(2);
  });

  // Catches: rounding splitting a repeated eigenvalue in two, or making it complex.
  it("still finds a repeated eigenvalue through rounding", () => {
    const e = eigen(m(1.1, 0.1, -0.1, 0.9));
    expect(e.kind === "real" && e.pairs.length).toBe(1);
  });
});

describe("orientation", () => {
  // Catches: rounding noise in a determinant painting a flattened square as flipped while
  // the description says area 0.
  it.each([
    [1e-12, "flat"],
    [-1e-12, "flat"],
    [0.5, "kept"],
    [-0.5, "flipped"],
  ] as const)("reads det %s as %s", (det, expected) => {
    expect(orientation(det)).toBe(expected);
  });
});
