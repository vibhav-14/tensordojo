import { describe, expect, it } from "vitest";
import {
  characteristicPolynomial,
  directionDegrees,
  iterate,
  probe,
  unitVector,
} from "./eigen-direction-finder-math";
import { eigen, type Matrix } from "./matrix-math";

const m = (a: number, b: number, c: number, d: number): Matrix => ({ a, b, c, d });
// Eigenvalues 4 along (1, 2) and 1 along (1, −1): the lessons' worked example.
const LESSON = m(2, 1, 2, 3);
const ROTATION = m(0, -1, 1, 0);
const SHEAR = m(1, 1, 0, 1);
const PROJECTION = m(0.2, 0.4, 0.4, 0.8);

describe("probe", () => {
  // Catches: an eigenvector the lab reports as turned, or one with the wrong eigenvalue. Every
  // direction the eigen solver returns must satisfy A x = lambda x in the probe too.
  it.each([
    ["two eigenvalues", LESSON],
    ["a negative eigenvalue", m(1, 2, 2, 1)],
    ["a symmetric matrix", m(2.5, 1, 1, 1)],
    ["a singular matrix", PROJECTION],
    ["a shear, with one direction", SHEAR],
    ["a triangular matrix", m(3, 2.5, 0, -2)],
  ])("agrees with the eigenpairs of %s", (_name, matrix) => {
    const result = eigen(matrix);
    if (result.kind !== "real") throw new Error(`expected real, got ${result.kind}`);
    for (const { value, vector } of result.pairs) {
      const p = probe(matrix, directionDegrees(vector));
      expect(p.image.x).toBeCloseTo(value * p.x.x, 9);
      expect(p.image.y).toBeCloseTo(value * p.x.y, 9);
      expect(p.rayleigh).toBeCloseTo(value, 9);
      expect(p.alignment).toBe(Math.abs(value) < 1e-9 ? "zero" : "eigen");
    }
  });

  // Catches: a vector flipped to its opposite side read as turned; it is still on its line.
  it("counts a flip as staying on the line", () => {
    const p = probe(m(1, 2, 2, 1), 135);
    expect(p.alignment).toBe("eigen");
    expect(p.turn).toBeCloseTo(180, 6);
    expect(p.rayleigh).toBeCloseTo(-1, 9);
  });

  // Catches: (1, 0) under the lesson's matrix, which goes to (2, 2): a 45° turn, √8 as long.
  it("measures the turn and the stretch of a vector that is not an eigenvector", () => {
    const p = probe(LESSON, 0);
    expect(p.turn).toBeCloseTo(45, 9);
    expect(p.stretch).toBeCloseTo(Math.sqrt(8), 9);
    expect(p.alignment).toBe("turned");
  });

  // Catches: a real direction found for a rotation, which has none.
  it("turns every direction under a rotation", () => {
    for (let degrees = 0; degrees < 360; degrees += 1) {
      const p = probe(ROTATION, degrees);
      expect(p.alignment).toBe("turned");
      expect(p.turn).toBeCloseTo(90, 9);
    }
  });

  // Catches: "close by" shown far from the direction, or missing next to it. (1, 2) is at 63.43°.
  it.each([
    [63, "near"],
    [64, "near"],
    [50, "turned"],
    [243, "near"],
  ])("at %d° is %s", (degrees, alignment) => {
    expect(probe(LESSON, degrees).alignment).toBe(alignment);
  });

  // Catches: "close by" read from how little A turns x. The first two matrices turn every vector by
  // under 2 degrees, though one has no eigen-direction and the other's are 45 degrees away; the
  // third turns x by almost 90 degrees although it is half a degree from an eigen-direction.
  it.each([
    ["no eigen-direction", m(3, -0.1, 0.1, 3), 0, "turned"],
    ["eigen-directions far away", m(3, 0, 0, 2.9), 45, "turned"],
    ["an eigen-direction with eigenvalue 0", m(0.2, 0.4, 0.4, 0.8), 333, "near"],
  ])(
    "judges closeness by the distance to an eigenvector: %s",
    (_name, matrix, degrees, expected) => {
      expect(probe(matrix, degrees).alignment).toBe(expected);
    },
  );

  // Catches: a turn angle of NaN when A x = 0 and there is no direction to compare with.
  it("has no turn for a vector the matrix sends to zero", () => {
    const p = probe(m(0, 0, 0, 0), 30);
    expect(p).toMatchObject({ alignment: "zero", turn: null });
    expect(p.stretch).toBe(0);
  });
});

describe("iterate", () => {
  const run = (matrix: Matrix, start: number, steps: number) => {
    let degrees = start;
    for (let k = 0; k < steps; k++) degrees = iterate(matrix, degrees)!;
    return degrees;
  };

  // Catches: a missing rescale or a wrong product: the lesson's table gives (0.514, 0.857)
  // after two steps from (1, 0) and heads for (1, 2)/√5.
  it("follows the lesson's worked run to the dominant eigenvector", () => {
    const second = unitVector(run(LESSON, 0, 2));
    expect(second.x).toBeCloseTo(0.514, 3);
    expect(second.y).toBeCloseTo(0.857, 3);
    const late = probe(LESSON, run(LESSON, 0, 25));
    expect(late.rayleigh).toBeCloseTo(4, 9);
    expect(late.x.x).toBeCloseTo(1 / Math.sqrt(5), 9);
  });

  // Catches: a complex pair made to look as if it settles; the vector circles forever.
  it("circles under a rotation", () => {
    expect(run(ROTATION, 10, 1)).toBeCloseTo(100, 9);
    expect(run(ROTATION, 10, 4)).toBeCloseTo(10, 9);
  });

  // Catches: eigenvalues of equal size, 3 and −3, made to look as if they settle.
  it("alternates when the top eigenvalues tie in size", () => {
    const tie = m(3, 0, 0, -3);
    expect(run(tie, 30, 1)).toBeCloseTo(330, 9);
    expect(run(tie, 30, 2)).toBeCloseTo(30, 9);
  });

  // Catches: a division by zero when the vector lies in the null space.
  it("stops when the matrix sends the vector to zero", () => {
    // (2, −1) is in the null space of the projection onto (1, 2).
    expect(iterate(PROJECTION, directionDegrees({ x: 2, y: -1 }))).toBeNull();
  });
});

describe("characteristicPolynomial", () => {
  // Catches: a sign error in the trace term; p must vanish at the eigenvalues.
  it.each([LESSON, m(1, 2, 2, 1), SHEAR, PROJECTION])(
    "vanishes at the eigenvalues of %o",
    (matrix) => {
      const result = eigen(matrix);
      if (result.kind !== "real") throw new Error(`expected real, got ${result.kind}`);
      for (const { value } of result.pairs) {
        expect(characteristicPolynomial(matrix, value)).toBeCloseTo(0, 9);
      }
    },
  );

  // Catches: real roots claimed for a rotation, whose p(λ) = λ² + 1 never reaches zero.
  it("stays positive for a rotation", () => {
    expect(characteristicPolynomial(ROTATION, 0)).toBe(1);
    expect(characteristicPolynomial(ROTATION, 2)).toBe(5);
  });
});

describe("directionDegrees", () => {
  // Catches: a negative angle, which the 0 to 360 slider cannot show.
  it("runs from 0 to 360", () => {
    expect(directionDegrees({ x: 0, y: -2 })).toBe(270);
    expect(directionDegrees({ x: 3, y: 0 })).toBe(0);
    for (const degrees of [0, 45, 135, 200, 359]) {
      expect(directionDegrees(unitVector(degrees))).toBeCloseTo(degrees, 9);
    }
  });
});
