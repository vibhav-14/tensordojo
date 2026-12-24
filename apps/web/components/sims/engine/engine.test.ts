import { describe, expect, it } from "vitest";
import { createSensor, gustForce, NO_SENSOR_FAULTS } from "./faults";
import { rk4, semiImplicitEuler } from "./integrators";
import { solve, symmetricEigen } from "./linalg";
import { createRng } from "./prng";

describe("createRng", () => {
  // Catches: a generator whose output depends on anything but the seed breaks replay by URL.
  it("gives the same sequence for the same seed and a different one for another seed", () => {
    const draw = (seed: number) => {
      const rng = createRng(seed);
      return Array.from({ length: 6 }, () => [rng.next(), rng.normal()]).flat();
    };
    expect(draw(42)).toEqual(draw(42));
    expect(draw(42)).not.toEqual(draw(43));
  });

  // Catches: a biased or badly scaled generator makes every noise level in every sim wrong.
  it("draws uniforms in [0, 1) and standard normals with mean 0 and variance 1", () => {
    const rng = createRng(7);
    const n = 40_000;
    let mean = 0;
    let square = 0;
    let uniformMean = 0;
    for (let i = 0; i < n; i++) {
      const u = rng.next();
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThan(1);
      uniformMean += u / n;
      const z = rng.normal();
      mean += z / n;
      square += (z * z) / n;
    }
    expect(uniformMean).toBeCloseTo(0.5, 2);
    expect(mean).toBeCloseTo(0, 1);
    expect(square).toBeCloseTo(1, 1);
  });
});

describe("integrators", () => {
  // x'' = -x: position, velocity. Exact solution from (1, 0) is (cos t, -sin t).
  const oscillator = (x: readonly number[]) => [x[1], -x[0]];

  // Catches: a wrong RK4 weight turns a fourth-order method into a first-order one.
  it("RK4 tracks the harmonic oscillator to fourth-order accuracy", () => {
    const error = (dt: number) => {
      let x = [1, 0];
      for (let i = 0; i < Math.round(2 / dt); i++) x = rk4(oscillator, x, dt);
      return Math.abs(x[0] - Math.cos(2));
    };
    expect(error(0.01)).toBeLessThan(1e-9);
    // Halving dt cuts the error about 16 times.
    expect(error(0.02) / error(0.01)).toBeGreaterThan(12);
  });

  // Catches: updating positions with the old velocity is explicit Euler, whose energy grows.
  it("semi-implicit Euler keeps the oscillator's energy bounded over many periods", () => {
    let x = [1, 0];
    let worst = 0;
    for (let i = 0; i < 20_000; i++) {
      x = semiImplicitEuler(oscillator, x, 0.05, 1);
      worst = Math.max(worst, Math.abs(0.5 * (x[0] ** 2 + x[1] ** 2) - 0.5));
    }
    expect(worst).toBeLessThan(0.02);
  });
});

describe("linalg", () => {
  // Catches: a pivoting slip returns a wrong mixer for the quadrotor.
  it("solves a linear system that needs a row swap", () => {
    const x = solve(
      [
        [0, 2, 1],
        [1, 1, 0],
        [3, 0, 1],
      ],
      [5, 3, 6],
    );
    [1, 2, 1].forEach((value, i) => expect(x[i]).toBeCloseTo(value, 10));
  });

  // Catches: a wrong rotation sign leaves the covariance ellipsoid misaligned or the wrong size.
  it("decomposes a symmetric matrix into eigenvalues and orthonormal eigenvectors", () => {
    const s = [
      [4, 1, 0.5],
      [1, 3, 0.2],
      [0.5, 0.2, 1],
    ];
    const { values, vectors } = symmetricEigen(s);
    for (let k = 0; k < 3; k++) {
      const v = vectors.map((row) => row[k]);
      const sv = s.map((row) => row.reduce((sum, sij, j) => sum + sij * v[j], 0));
      sv.forEach((value, i) => expect(value).toBeCloseTo(values[k] * v[i], 9));
      expect(Math.hypot(...v)).toBeCloseTo(1, 12);
    }
    expect(values.reduce((a, b) => a + b, 0)).toBeCloseTo(8, 10);
  });
});

describe("sensor faults", () => {
  const read = (faults: Partial<typeof NO_SENSOR_FAULTS>, n: number, baseNoise = 0) => {
    const sensor = createSensor(0.01, baseNoise);
    const rng = createRng(3);
    return Array.from({ length: n }, (_, i) =>
      sensor.read(i, { ...NO_SENSOR_FAULTS, ...faults }, rng),
    );
  };

  // Catches: a fault that does not reach the reading, or reaches it scaled wrongly.
  it("adds the bias and delays readings by whole steps", () => {
    expect(read({ bias: 0.5 }, 3)).toEqual([0.5, 1.5, 2.5]);
    // 0.02 s at 0.01 s per step: nothing for two steps, then each reading two steps late.
    expect(read({ delay: 0.02 }, 5)).toEqual([null, null, 0, 1, 2]);
  });

  // Catches: dropout that loses every reading, or none, whatever the probability says.
  it("loses about the dropout fraction of readings", () => {
    const lost = read({ dropout: 0.3 }, 10_000).filter((r) => r === null).length;
    expect(lost / 10_000).toBeCloseTo(0.3, 1);
  });

  // Catches: switching a fault on shifts the noise sequence, so a replay with the fault diverges
  // from the plain run at every later step, not only where the fault acts.
  it("draws the same noise whatever the faults are", () => {
    const plain = read({}, 50, 0.1);
    const lossy = read({ dropout: 0.5 }, 50, 0.1);
    lossy.forEach((r, i) => {
      if (r !== null) expect(r).toBe(plain[i]);
    });
  });

  // Catches: a gust with a jump at its start or end, which kicks the controller unrealistically.
  it("ramps a gust smoothly from zero to its peak and back", () => {
    const gust = { force: [2, 0, 0] as const, duration: 1 };
    expect(gustForce(gust, 0)[0]).toBe(0);
    expect(gustForce(gust, 0.5)[0]).toBeCloseTo(2, 12);
    expect(gustForce(gust, 1)[0]).toBeCloseTo(0, 12);
    expect(gustForce(gust, 1.5)).toEqual([0, 0, 0]);
  });
});
