import { describe, expect, it } from "vitest";
import { NO_FAULTS, type Vec3 } from "../engine/faults";
import { finalChannels, run } from "../engine/testing";
import {
  GRAVITY,
  hoverSpeed,
  mix,
  QUAD,
  quadrotorDefinition,
  stepBody,
  testSignal,
  wrench,
  type Four,
  type QuadGains,
  type QuadParams,
  type RigidState,
} from "./model";
import { conjugate, fromEuler, rotate, toEuler } from "./rotation";

const CALM: Vec3 = [0, 0, 0];
const degrees = (angle: number) => (angle * 180) / Math.PI;

const atRest = (speed: number): RigidState => ({
  position: [0, 0, 5],
  velocity: [0, 0, 0],
  attitude: [1, 0, 0, 0],
  rates: [0, 0, 0],
  rotors: [speed, speed, speed, speed],
});

function fly(p: QuadParams, start: RigidState, commands: Four, seconds: number) {
  let s = start;
  for (let i = 0; i < Math.round(seconds / 0.002); i++) s = stepBody(p, s, commands, CALM, 0.002);
  return s;
}

describe("rotations", () => {
  // Catches: a sign or order slip that shows the drone rolling the wrong way.
  it("rolls right-handed about forward and round-trips Euler angles", () => {
    // Positive roll lifts the left side: body left (+y) points up.
    const left = rotate(fromEuler(Math.PI / 2, 0, 0), [0, 1, 0]);
    [0, 0, 1].forEach((c, i) => expect(left[i]).toBeCloseTo(c, 12));
    const angles = toEuler(fromEuler(0.3, -0.5, 2));
    expect(angles.roll).toBeCloseTo(0.3, 12);
    expect(angles.pitch).toBeCloseTo(-0.5, 12);
    expect(angles.yaw).toBeCloseTo(2, 12);
    const q = fromEuler(0.3, -0.5, 2);
    const back = rotate(conjugate(q), rotate(q, [1, 2, 3]));
    [1, 2, 3].forEach((c, i) => expect(back[i]).toBeCloseTo(c, 12));
  });
});

describe("quadrotor airframe", () => {
  // Catches: a wrong thrust, mass or gravity constant, which makes equal hover thrust climb.
  it("hovers at equilibrium thrust", () => {
    const hover = hoverSpeed(QUAD);
    const s = fly(QUAD, atRest(hover), [hover, hover, hover, hover], 5);
    expect(s.position[2]).toBeCloseTo(5, 9);
    s.velocity.forEach((v) => expect(v).toBeCloseTo(0, 9));
    s.rates.forEach((w) => expect(w).toBeCloseTo(0, 9));
  });

  // Catches: wind that pushes nothing, or a gust above the centre that tips the drone upwind.
  // After one short step from rest, velocity is F dt / m and the rates are (r x F) dt / I.
  it("is pushed and tipped by a force above its centre", () => {
    const hover = hoverSpeed(QUAD);
    const dt = 1e-4;
    const s = stepBody(QUAD, atRest(hover), [hover, hover, hover, hover], [1, 2, 0], dt);
    expect(s.velocity[0] / dt).toBeCloseTo(1 / QUAD.mass, 3);
    expect(s.velocity[1] / dt).toBeCloseTo(2 / QUAD.mass, 3);
    // Wind along +y lifts the upwind right side: a negative roll. Along +x, nose down.
    expect((s.rates[0] * QUAD.inertia[0]) / dt).toBeCloseTo(-2 * QUAD.gustArm, 4);
    expect((s.rates[1] * QUAD.inertia[1]) / dt).toBeCloseTo(1 * QUAD.gustArm, 4);
  });

  // Catches: drag with the wrong sign or scale. Falling, it must balance weight: v = m g / c.
  it("falls at the terminal velocity drag sets", () => {
    const s = fly(QUAD, atRest(0), [0, 0, 0, 0], 40);
    expect(s.velocity[2]).toBeCloseTo((-QUAD.mass * GRAVITY) / QUAD.drag, 2);
  });

  // Catches: a wrong gyroscopic term. Torque-free, the world angular momentum is constant.
  it("conserves angular momentum and energy when it tumbles freely", () => {
    const free = { ...QUAD, angularDrag: 0 };
    const start = { ...atRest(0), rates: [3, -2, 5] as const };
    const momentum = (s: RigidState) =>
      rotate(s.attitude, s.rates.map((w, i) => w * free.inertia[i]!) as unknown as Vec3);
    const energy = (s: RigidState) =>
      s.rates.reduce((sum, w, i) => sum + (free.inertia[i]! * w * w) / 2, 0);
    const end = fly(free, start, [0, 0, 0, 0], 4);
    expect(end.rates[0]).not.toBeCloseTo(3, 1);
    momentum(end).forEach((h, i) => expect(h).toBeCloseTo(momentum(start)[i]!, 7));
    expect(energy(end)).toBeCloseTo(energy(start), 7);
  });

  // Catches: a mixer row with a flipped sign, which turns a correction into a flip.
  it("mixes a thrust and torque into rotor thrusts that produce exactly them", () => {
    const wanted: Vec3 = [0.12, -0.2, 0.03];
    const { thrust, torque } = wrench(QUAD, mix(QUAD, 10, wanted));
    expect(thrust).toBeCloseTo(10, 12);
    torque.forEach((t, i) => expect(t).toBeCloseTo(wanted[i]!, 12));
  });
});

describe("cascaded attitude control", () => {
  // Catches: a step meter that takes the jump from a changed axis or size for a step.
  it("measures only whole steps of one axis and size", () => {
    const steps = (seconds: number) => Math.round(seconds / quadrotorDefinition.dt);
    const change = { 1: { axis: "pitch" }, 2: { amplitude: 0.3 } } as const;
    for (const patch of Object.values(change)) {
      // The signal steps at 1, 2, 4, 6 and 8 s; the change comes in the middle of a plateau.
      const samples = run(quadrotorDefinition, 9, {}, { schedule: { [steps(5)]: patch } });
      const at = (t: number) => samples[steps(t) - 1]!.channels;
      expect(at(4.9).settling).toBeLessThan(0.5);
      expect(at(7.9).settling).toBeNaN();
      expect(at(7.9).overshoot).toBeNaN();
      expect(at(8.9).settling).toBeLessThan(0.5);
      expect(at(8.9).overshoot).toBeLessThan(0.05);
    }
  });

  // Catches: a derivative gain that does nothing, or pushes the wrong way.
  it("overshoots less with the rate loop's D term", () => {
    const overshoot = (kd: number) =>
      finalChannels(quadrotorDefinition, 6, {
        gains: { attitude: { kp: 15, ki: 0 }, rate: { kp: 60, ki: 0, kd } },
      }).overshoot;
    expect(overshoot(0)).toBeGreaterThan(0.02);
    expect(overshoot(0.5)).toBeLessThan(0.005);
  });

  // Catches: a loop closed with the wrong sign or axis, or altitude hold that sinks in a tilt.
  it.each(["roll", "pitch"] as const)("tracks %s steps, holds height and stays near", (axis) => {
    const samples = run(quadrotorDefinition, 13, { axis });
    const other = axis === "roll" ? "pitch" : "roll";
    // The end of the first plateau, a second after the step to +15 degrees.
    const settled = samples[Math.round(1.95 / quadrotorDefinition.dt)]!.channels;
    expect(degrees(settled[axis])).toBeCloseTo(15, 0);
    const end = samples.at(-1)!.channels;
    expect(end.settling).toBeLessThan(0.5);
    expect(end.overshoot).toBeLessThan(0.05);
    for (const { channels: c } of samples) {
      expect(Math.abs(degrees(c[other]))).toBeLessThan(0.5);
      expect(c.z).toBeCloseTo(3, 0);
      expect(Math.hypot(c.x, c.y)).toBeLessThan(3);
    }
  });

  // Catches: gain sliders that do not reach the loop, or a step meter that misses the overshoot.
  it("overshoots when the attitude gain outruns the rate loop", () => {
    const gains = (kp: number): QuadGains => ({
      ...quadrotorDefinition.inputs.gains,
      attitude: { kp, ki: 0 },
    });
    const overshoot = (kp: number) =>
      finalChannels(quadrotorDefinition, 6, { gains: gains(kp) }).overshoot;
    expect(overshoot(15)).toBeGreaterThan(0.15);
    expect(overshoot(4)).toBeLessThan(0.02);
  });

  // Catches: the gyro fault not reaching the controller. With no attitude I term, the rate loop
  // holds the biased gyro at kp * error, so the drone rests at -bias / kp on every axis. The
  // Euler angles differ from that by the axes' cross term, 0.05^2 / 2, hence two decimals.
  it("holds the wrong angle by the gyro bias over the attitude gain", () => {
    const faults = { ...NO_FAULTS, sensor: { ...NO_FAULTS.sensor, bias: 0.3 } };
    const gains: QuadGains = {
      attitude: { kp: 6, ki: 0 },
      rate: { kp: 20, ki: 60, kd: 0.2 },
    };
    const end = finalChannels(quadrotorDefinition, 6, { faults, gains, amplitude: 0 });
    expect(end.roll).toBeCloseTo(-0.3 / 6, 2);
    expect(end.pitch).toBeCloseTo(-0.3 / 6, 2);
    // The attitude I term takes the error out.
    const fixed = { ...gains, attitude: { kp: 6, ki: 6 } };
    expect(
      finalChannels(quadrotorDefinition, 10, { faults, gains: fixed, amplitude: 0 }).roll,
    ).toBeCloseTo(0, 2);
  });

  // Catches: a motor-loss switch that changes nothing, or a drone that falls through the ground.
  it("tips over and ends on the ground after losing any one motor", () => {
    for (const lostMotor of [0, 1, 2, 3]) {
      const samples = run(
        quadrotorDefinition,
        4,
        { amplitude: 0 },
        {
          schedule: { 250: { lostMotor } },
        },
      );
      const end = samples.at(-1)!.channels;
      expect(end.crashed).toBe(1);
      expect(Math.min(...samples.map((s) => s.channels.z))).toBeGreaterThan(0);
      const tilt = Math.max(...samples.map((s) => Math.hypot(s.channels.roll, s.channels.pitch)));
      expect(degrees(tilt)).toBeGreaterThan(60);
    }
  });

  // Catches: hidden randomness or state that makes a replayed run diverge.
  it("replays exactly from the seed", () => {
    const sensor = { bias: 0, noise: 0.1, dropout: 0.1, delay: 0.004 };
    const play = (seed: number) =>
      run(quadrotorDefinition, 3, { faults: { ...NO_FAULTS, sensor } }, { seed });
    expect(play(3)).toEqual(play(3));
    expect(play(3)).not.toEqual(play(4));
  });
});

// Catches: a test signal that pushes the drone further away every period.
it("the test signal is level first and balanced over a period", () => {
  expect([0, 0.9].map((t) => testSignal(t, 2))).toEqual([0, 0]);
  expect([1.1, 1.9, 2.1, 3.9, 4.1, 5.9, 6.1].map((t) => testSignal(t, 2))).toEqual([
    2, 2, -2, -2, 2, 2, -2,
  ]);
});
