import { describe, expect, it } from "vitest";
import { NO_FAULTS } from "../engine/faults";
import { replay, SimLoop } from "../engine/loop";
import { createRng } from "../engine/prng";
import {
  ARM_DT,
  ARM_INPUTS,
  ARM_PARAMS,
  armDefinition,
  createArm,
  forwardKinematics,
  inverseKinematics,
  kineticEnergy,
  type ArmInputs,
} from "./model";

const run = (inputs: ArmInputs, seconds: number, seed = 1) => {
  const model = createArm();
  const rng = createRng(seed);
  for (let i = 0; i < Math.round(seconds / ARM_DT); i++) model.step(ARM_DT, inputs, rng);
  return model;
};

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
    const model = createArm(params);
    model.state.qd[0] = 2;
    model.state.qd[1] = -3;
    const inputs: ArmInputs = { ...ARM_INPUTS, gains: { kp: 0, ki: 0, kd: 0 } };
    const start = kineticEnergy(params, model.state);
    const rng = createRng(1);
    for (let i = 0; i < 2000; i++) model.step(ARM_DT, inputs, rng);
    expect(kineticEnergy(params, model.state)).toBeCloseTo(start, 6);
  });

  // Catches: a PID that never settles (wrong sign, missing I term) or settles off target.
  it.each(["up", "down"] as const)(
    "joint PID brings the tip to the target with elbow %s",
    (elbow) => {
      const model = run({ ...ARM_INPUTS, target: [-0.6, 1.2], elbow }, 6);
      expect(model.channels().tipError).toBeLessThan(1e-3);
      expect(Math.abs(model.state.qd[0]) + Math.abs(model.state.qd[1])).toBeLessThan(1e-2);
    },
  );

  // Catches: the sensor-fault hook not reaching the controller; a biased encoder must leave a
  // steady-state error equal to the bias, because the PID drives the reading, not the truth.
  it("settles off target by the encoder bias", () => {
    const faults = { ...NO_FAULTS, sensor: { ...NO_FAULTS.sensor, bias: 0.05 } };
    const model = run({ ...ARM_INPUTS, faults }, 6);
    expect(model.state.qTarget[0] - model.state.q[0]).toBeCloseTo(0.05, 3);
    expect(model.state.qTarget[1] - model.state.q[1]).toBeCloseTo(0.05, 3);
  });

  // Catches: hidden state (a Math.random, a wall clock) that makes a replayed run diverge.
  it("replays a run with mid-run input changes exactly", () => {
    const loop = new SimLoop(armDefinition, 9);
    const noisy = { ...NO_FAULTS, sensor: { bias: 0, noise: 0.01, dropout: 0.2, delay: 0.01 } };
    loop.setInputs({ faults: noisy });
    const live = [];
    for (let i = 0; i < 1500; i++) {
      if (i === 500) loop.setInputs({ target: [0.2, 1.4], elbow: "down" });
      live.push(loop.step());
    }
    expect(replay(armDefinition, 9, loop.log, 1500)).toEqual(live);
    expect(replay(armDefinition, 10, loop.log, 1500)).not.toEqual(live);
  });
});
