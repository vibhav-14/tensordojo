import { describe, expect, it } from "vitest";
import { NO_FAULTS } from "../engine/faults";
import { createRng } from "../engine/prng";
import { finalChannels, run, type Schedule } from "../engine/testing";
import {
  ARM_PARAMS,
  armDefinition,
  createArm,
  forwardKinematics,
  inverseKinematics,
  kineticEnergy,
  type ArmInputs,
} from "./model";

describe("two-link arm kinematics", () => {
  // Catches: a sign slip in IK sends the arm to the mirror point or the wrong elbow branch.
  it.each([
    [1.1, 0.9],
    [-0.4, 1.3],
    [0.3, -1.2],
    [1.75, 0.1],
  ])("IK then FK returns the target (%f, %f) on both elbow branches", (x, y) => {
    for (const elbow of ["up", "down"] as const) {
      const { q, reachable } = inverseKinematics(ARM_PARAMS, [x, y], elbow);
      expect(reachable).toBe(true);
      const { tip } = forwardKinematics(ARM_PARAMS, q);
      expect(tip[0]).toBeCloseTo(x, 10);
      expect(tip[1]).toBeCloseTo(y, 10);
    }
  });

  // Catches: elbow up and down swapped, so the toggle does the opposite of its label.
  it("puts the elbow above the base-to-target line for elbow up and below for elbow down", () => {
    const side = (elbow: "up" | "down") => {
      const { q } = inverseKinematics(ARM_PARAMS, [1.2, 0], elbow);
      return forwardKinematics(ARM_PARAMS, q).elbow[1];
    };
    expect(side("up")).toBeGreaterThan(0);
    expect(side("down")).toBeLessThan(0);
  });

  // Catches: an unreachable target producing NaN joint angles that freeze the scene.
  it("points the stretched arm at an out-of-reach target", () => {
    const { q, reachable } = inverseKinematics(ARM_PARAMS, [3, 3], "up");
    expect(reachable).toBe(false);
    expect(q[1]).toBeCloseTo(0, 10);
    expect(q[0]).toBeCloseTo(Math.PI / 4, 10);
  });
});

describe("two-link arm dynamics and control", () => {
  // Catches: a wrong Coriolis or inertia term, which makes a free arm gain or lose energy.
  it("conserves kinetic energy with no torque and no friction", () => {
    const params = { ...ARM_PARAMS, damping: 0 };
    const arm = createArm(params);
    arm.state.qd = [2, -3];
    const inputs = { ...armDefinition.inputs, gains: { kp: 0, ki: 0, kd: 0 } };
    const start = kineticEnergy(params, arm.state);
    const rng = createRng(1);
    for (let i = 0; i < 2000; i++) {
      arm.step(armDefinition.dt, inputs, rng, { t: 0, force: [0, 0, 0] });
    }
    expect(kineticEnergy(params, arm.state)).toBeCloseTo(start, 6);
    expect(arm.state.qd).not.toEqual([2, -3]);
  });

  // Catches: a PID that never settles (wrong sign, windup) or settles off target, on either
  // elbow or with either integrator.
  it.each([
    ["up", "rk4"],
    ["down", "rk4"],
    ["up", "semi-implicit-euler"],
  ] as const)("the PID holds the tip on the target: elbow %s, %s", (elbow, integrator) => {
    const samples = run(armDefinition, 6, { target: [-0.6, 1.2], elbow, integrator });
    const at = (t: number) => samples[Math.round(t / armDefinition.dt) - 1]!.channels;
    expect(at(2).tipError).toBeLessThan(0.03);
    expect(at(6).tipError).toBeLessThan(1e-3);
    expect(at(6).tipX).toBeCloseTo(-0.6, 2);
    expect(at(6).tipY).toBeCloseTo(1.2, 2);
  });

  // Catches: a joint that goes the long way round, or a target shown a turn away from the joint
  // that has reached it. Straight across the -x axis, joint 1's IK angle jumps by almost 360.
  it("turns the short way when the target crosses behind the base", () => {
    const samples = run(
      armDefinition,
      10,
      { target: [-1, 0.5] },
      { schedule: { 2000: { target: [-1, -0.5] } } },
    );
    const before = samples[1999]!.channels;
    const end = samples.at(-1)!.channels;
    expect(end.tipError).toBeLessThan(1e-3);
    expect(Math.abs(end.q1 - before.q1)).toBeLessThan(Math.PI / 2);
    expect(end.q1Target).toBeCloseTo(end.q1, 2);
    expect(end.q2Target).toBeCloseTo(end.q2, 2);
  });

  // Catches: an arm that reports no error because it did the best it could.
  it("reports how far an out-of-reach target still is", () => {
    const end = finalChannels(armDefinition, 6, { target: [2, 2] });
    const { l1, l2 } = ARM_PARAMS;
    expect(end.tipError).toBeCloseTo(Math.hypot(2, 2) - (l1 + l2), 2);
  });

  // Catches: the sensor-fault hook not reaching the controller; a biased encoder must leave a
  // steady error equal to the bias, because the PID drives the reading, not the truth.
  it("settles off target by the encoder bias", () => {
    const faults = { ...NO_FAULTS, sensor: { ...NO_FAULTS.sensor, bias: 0.05 } };
    const end = finalChannels(armDefinition, 10, { faults });
    expect(end.q1Target - end.q1).toBeCloseTo(0.05, 3);
    expect(end.q2Target - end.q2).toBeCloseTo(0.05, 3);
  });

  // Catches: a wrong tip Jacobian. A static push F needs joint torque -J^T F to hold.
  it("holds a steady push at the tip with the torque statics asks for", () => {
    const faults = { ...NO_FAULTS, disturbance: [0, 3, 0] as const };
    const end = finalChannels(armDefinition, 10, { faults });
    // With F along +y, tau1 = -F x_tip and tau2 = -F (x_tip - x_elbow).
    expect(end.torque1).toBeCloseTo(-3 * end.tipX, 2);
    expect(end.torque2).toBeCloseTo(-3 * (end.tipX - Math.cos(end.q1)), 2);
  });

  // Catches: hidden state (a Math.random, a wall clock) that makes a replayed run diverge.
  it("replays a noisy run with mid-run input changes exactly", () => {
    const sensor = { bias: 0, noise: 0.01, dropout: 0.2, delay: 0.01 };
    const schedule: Schedule<ArmInputs> = { 500: { target: [0.2, 1.4], elbow: "down" } };
    const play = (seed: number) =>
      run(armDefinition, 3, { faults: { ...NO_FAULTS, sensor } }, { seed, schedule });
    const first = play(9);
    expect(play(9)).toEqual(first);
    expect(play(10)).not.toEqual(first);
  });
});
