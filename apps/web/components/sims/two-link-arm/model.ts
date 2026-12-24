import { createSensor, NO_FAULTS } from "../engine/faults";
import { integrate, type Integrator } from "../engine/integrators";
import type { BaseInputs, SimDefinition, SimModel } from "../engine/model";

/** Two uniform rods on a horizontal table, so gravity does not act in the arm's plane. */
export interface ArmParams {
  l1: number;
  l2: number;
  m1: number;
  m2: number;
  /** Viscous friction at each joint, N m s/rad. */
  damping: number;
  /** Actuator limit, N m, applied to each joint. */
  maxTorque: number;
}

export type Elbow = "up" | "down";

export interface Gains {
  kp: number;
  ki: number;
  kd: number;
}

export interface ArmInputs extends BaseInputs {
  /** End-effector target on the table, metres. */
  target: readonly [number, number];
  elbow: Elbow;
  gains: Gains;
  integrator: Integrator;
}

export interface ArmState {
  q: [number, number];
  qd: [number, number];
  /** Integral of the joint-angle error, for the PID's I term. */
  integral: [number, number];
  /** The joint angles the encoders last delivered (they can be biased, noisy, late or lost). */
  measured: [number, number];
  /** The joint targets IK gave for the current target. */
  qTarget: [number, number];
  /** False when the target is out of reach and IK points the arm at it fully stretched. */
  reachable: boolean;
  torque: [number, number];
}

export const ARM_PARAMS: ArmParams = {
  l1: 1,
  l2: 0.8,
  m1: 1.2,
  m2: 0.8,
  damping: 0.05,
  maxTorque: 12,
};

/** x = l1 cos q1 + l2 cos(q1 + q2), y = l1 sin q1 + l2 sin(q1 + q2). */
export function forwardKinematics(
  { l1, l2 }: Pick<ArmParams, "l1" | "l2">,
  [q1, q2]: readonly [number, number],
): { elbow: [number, number]; tip: [number, number] } {
  const elbow: [number, number] = [l1 * Math.cos(q1), l1 * Math.sin(q1)];
  return {
    elbow,
    tip: [elbow[0] + l2 * Math.cos(q1 + q2), elbow[1] + l2 * Math.sin(q1 + q2)],
  };
}

/**
 * Analytic IK. cos q2 = (x^2 + y^2 - l1^2 - l2^2) / (2 l1 l2); elbow up takes q2 <= 0, which puts
 * the elbow on the counter-clockwise side of the base-to-target line. Out of reach, cos q2 is
 * clamped, so the arm points at the target fully stretched (or folded) instead of failing.
 */
export function inverseKinematics(
  { l1, l2 }: Pick<ArmParams, "l1" | "l2">,
  [x, y]: readonly [number, number],
  elbow: Elbow,
): { q: [number, number]; reachable: boolean } {
  const c2 = (x * x + y * y - l1 * l1 - l2 * l2) / (2 * l1 * l2);
  const reachable = Math.abs(c2) <= 1;
  const q2 = (elbow === "up" ? -1 : 1) * Math.acos(Math.min(1, Math.max(-1, c2)));
  const q1 = Math.atan2(y, x) - Math.atan2(l2 * Math.sin(q2), l1 + l2 * Math.cos(q2));
  return { q: [q1, q2], reachable };
}

/** Joint-space inertia matrix M(q) of two uniform rods (centre of mass at mid-link). */
export function massMatrix(p: ArmParams, q2: number): [[number, number], [number, number]] {
  const { l1, l2, m1, m2 } = p;
  const lc1 = l1 / 2;
  const lc2 = l2 / 2;
  const i1 = (m1 * l1 * l1) / 12;
  const i2 = (m2 * l2 * l2) / 12;
  const c2 = Math.cos(q2);
  const m11 = i1 + i2 + m1 * lc1 * lc1 + m2 * (l1 * l1 + lc2 * lc2 + 2 * l1 * lc2 * c2);
  const m12 = i2 + m2 * (lc2 * lc2 + l1 * lc2 * c2);
  const m22 = i2 + m2 * lc2 * lc2;
  return [
    [m11, m12],
    [m12, m22],
  ];
}

/** Kinetic energy, 1/2 qd^T M(q) qd. With no torque and no friction it is conserved. */
export function kineticEnergy(p: ArmParams, s: Pick<ArmState, "q" | "qd">): number {
  const [[a, b], [, d]] = massMatrix(p, s.q[1]);
  const [w1, w2] = s.qd;
  return 0.5 * (a * w1 * w1 + 2 * b * w1 * w2 + d * w2 * w2);
}

/**
 * M(q) qdd + C(q, qd) qd + b qd = tau + J^T F, with h = m2 l1 lc2 sin q2 and
 * C qd = [-h (2 qd1 qd2 + qd2^2), h qd1^2]. F is the disturbance force at the tip.
 */
export function armAcceleration(
  p: ArmParams,
  [q1, q2, w1, w2]: readonly number[],
  torque: readonly [number, number],
  tipForce: readonly [number, number],
): [number, number] {
  const [[a, b], [, d]] = massMatrix(p, q2);
  const h = p.m2 * p.l1 * (p.l2 / 2) * Math.sin(q2);
  const s1 = Math.sin(q1);
  const c1 = Math.cos(q1);
  const s12 = Math.sin(q1 + q2);
  const c12 = Math.cos(q1 + q2);
  // J^T F for the tip Jacobian of the forward kinematics above.
  const ext1 = (-p.l1 * s1 - p.l2 * s12) * tipForce[0] + (p.l1 * c1 + p.l2 * c12) * tipForce[1];
  const ext2 = -p.l2 * s12 * tipForce[0] + p.l2 * c12 * tipForce[1];
  const r1 = torque[0] + ext1 + h * (2 * w1 * w2 + w2 * w2) - p.damping * w1;
  const r2 = torque[1] + ext2 - h * w1 * w1 - p.damping * w2;
  const det = a * d - b * b;
  return [(d * r1 - b * r2) / det, (a * r2 - b * r1) / det];
}

/** Physics and control both run at 500 Hz. */
export const ARM_DT = 1 / 500;

const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

export function createArm(params: ArmParams = ARM_PARAMS): SimModel<ArmState, ArmParams, ArmInputs> {
  const encoders = [createSensor(ARM_DT, 0), createSensor(ARM_DT, 0)];
  const state: ArmState = {
    q: [Math.PI / 4, Math.PI / 3],
    qd: [0, 0],
    integral: [0, 0],
    measured: [Math.PI / 4, Math.PI / 3],
    qTarget: [Math.PI / 4, Math.PI / 3],
    reachable: true,
    torque: [0, 0],
  };
  return {
    state,
    params,
    step(dt, inputs, rng) {
      const ik = inverseKinematics(params, inputs.target, inputs.elbow);
      state.qTarget = ik.q;
      state.reachable = ik.reachable;
      // Joint PID on the measured angles, with the D term on measured velocity (no derivative
      // kick when the target jumps). A lost or late reading keeps the last one.
      const { kp, ki, kd } = inputs.gains;
      for (const j of [0, 1] as const) {
        const reading = encoders[j].read(state.q[j], inputs.faults.sensor, rng);
        if (reading !== null) state.measured[j] = reading;
        const error = wrapAngle(state.qTarget[j] - state.measured[j]);
        const raw = kp * error + ki * state.integral[j] - kd * state.qd[j];
        state.torque[j] = clamp(raw, params.maxTorque);
        // Anti-windup: integrate only while the actuator is not saturated.
        if (Math.abs(raw) < params.maxTorque) state.integral[j] += error * dt;
      }
      const force: [number, number] = [inputs.faults.disturbance[0], inputs.faults.disturbance[1]];
      const next = integrate(
        inputs.integrator,
        (x) => [x[2], x[3], ...armAcceleration(params, x, state.torque, force)],
        [...state.q, ...state.qd],
        dt,
        2,
      );
      state.q = [next[0], next[1]];
      state.qd = [next[2], next[3]];
    },
    channels() {
      const tip = forwardKinematics(params, state.q).tip;
      const goal = forwardKinematics(params, state.qTarget).tip;
      return {
        q1: state.q[0],
        q2: state.q[1],
        q1Target: state.qTarget[0],
        q2Target: state.qTarget[1],
        tipX: tip[0],
        tipY: tip[1],
        tipError: Math.hypot(tip[0] - goal[0], tip[1] - goal[1]),
        torque1: state.torque[0],
        torque2: state.torque[1],
      };
    },
  };
}

/** Wraps to (-pi, pi], so the PID turns the short way round. */
export function wrapAngle(angle: number): number {
  return angle - 2 * Math.PI * Math.ceil((angle - Math.PI) / (2 * Math.PI));
}

export const ARM_INPUTS: ArmInputs = {
  target: [1.1, 0.9],
  elbow: "up",
  gains: { kp: 40, ki: 8, kd: 8 },
  integrator: "rk4",
  faults: NO_FAULTS,
};

export const armDefinition: SimDefinition<ArmState, ArmParams, ArmInputs> = {
  dt: ARM_DT,
  params: ARM_PARAMS,
  inputs: ARM_INPUTS,
  create: createArm,
};
