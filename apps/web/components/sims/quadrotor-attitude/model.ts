import { createSensor, NO_FAULTS, type Vec3 } from "../engine/faults";
import { integrate } from "../engine/integrators";
import type { BaseInputs, SimDefinition, SimModel } from "../engine/model";
import {
  conjugate,
  cross,
  fromEuler,
  multiply,
  normalize,
  rotate,
  toEuler,
  type Quaternion,
} from "./rotation";

// World axes: x east, y north, z up. Body axes: x forward, y left, z up. SI units throughout.

export interface QuadParams {
  mass: number;
  /** Principal moments of inertia, kg m^2. */
  inertia: Vec3;
  /** Rotor offset from the centre along each body axis, metres (an X frame). */
  arm: number;
  /** Thrust = kThrust w^2, N per (rad/s)^2. */
  kThrust: number;
  /** Rotor drag torque per newton of thrust, metres. */
  torqueRatio: number;
  /** Fastest the rotors spin, rad/s. */
  maxSpeed: number;
  /** First-order lag of a rotor behind its command, seconds. */
  motorLag: number;
  /** Linear air drag on the body, N per m/s. */
  drag: number;
  /** Linear air drag on rotation, N m per rad/s. */
  angularDrag: number;
  /** The wind pushes this far above the centre of mass, so a gust also tips the body. */
  gustArm: number;
}

export const GRAVITY = 9.81;

export const QUAD: QuadParams = {
  mass: 1,
  inertia: [0.01, 0.01, 0.018],
  arm: 0.14,
  kThrust: 1e-5,
  torqueRatio: 0.016,
  maxSpeed: 750,
  motorLag: 0.025,
  drag: 0.25,
  angularDrag: 0.002,
  gustArm: 0.04,
};

/** Where each rotor sits (signs of body x and y) and the sign of its drag torque about z. */
export const ROTORS = [
  { name: "front left", x: 1, y: 1, spin: 1 },
  { name: "front right", x: 1, y: -1, spin: -1 },
  { name: "rear right", x: -1, y: -1, spin: 1 },
  { name: "rear left", x: -1, y: 1, spin: -1 },
] as const;

export type Four = [number, number, number, number];

export interface RigidState {
  position: Vec3;
  velocity: Vec3;
  attitude: Quaternion;
  /** Body rates, rad/s. */
  rates: Vec3;
  /** Rotor speeds, rad/s. */
  rotors: Four;
}

export const hoverSpeed = (p: QuadParams) =>
  Math.sqrt((p.mass * GRAVITY) / (ROTORS.length * p.kThrust));

/** Thrust and body torque of four rotor thrusts. */
export function wrench(
  p: QuadParams,
  thrusts: readonly number[],
): { thrust: number; torque: Vec3 } {
  let thrust = 0;
  const torque: [number, number, number] = [0, 0, 0];
  ROTORS.forEach(({ x, y, spin }, i) => {
    const f = thrusts[i]!;
    thrust += f;
    // r x F for a force along body z, plus the reaction to the air dragging on the blades.
    torque[0] += y * p.arm * f;
    torque[1] -= x * p.arm * f;
    torque[2] += spin * p.torqueRatio * f;
  });
  return { thrust, torque };
}

/** The mixer: the inverse of `wrench`. The X layout makes its columns orthogonal. */
export function mix(p: QuadParams, thrust: number, torque: Vec3): Four {
  return ROTORS.map(
    ({ x, y, spin }) =>
      (thrust + (y * torque[0] - x * torque[1]) / p.arm + (spin * torque[2]) / p.torqueRatio) /
      ROTORS.length,
  ) as Four;
}

const pack = (s: RigidState) => [
  ...s.position,
  ...s.attitude,
  ...s.velocity,
  ...s.rates,
  ...s.rotors,
];
/** Position and attitude come first, so semi-implicit Euler steps them with the new velocities. */
const POSITION_LIKE = 7;

function unpack(x: readonly number[]): RigidState {
  const at = <T>(from: number, to: number) => x.slice(from, to) as unknown as T;
  return {
    position: at(0, 3),
    attitude: at(3, 7),
    velocity: at(7, 10),
    rates: at(10, 13),
    rotors: at(13, 17),
  };
}

/**
 * Newton-Euler: m v' = R T e3 - m g e3 - c v + F, I w' = tau - w x I w - d w + r x R^T F,
 * q' = q (0, w) / 2, and each rotor w_i' = (command_i - w_i) / lag.
 */
function derivative(p: QuadParams, x: readonly number[], commands: Four, force: Vec3): number[] {
  const s = unpack(x);
  const thrusts = s.rotors.map((speed) => p.kThrust * speed * speed);
  const { thrust, torque } = wrench(p, thrusts);
  const lift = rotate(s.attitude, [0, 0, thrust]);
  const gravity: Vec3 = [0, 0, -p.mass * GRAVITY];
  const tip = cross([0, 0, p.gustArm], rotate(conjugate(s.attitude), force));
  const spin: Vec3 = [
    p.inertia[0] * s.rates[0],
    p.inertia[1] * s.rates[1],
    p.inertia[2] * s.rates[2],
  ];
  const gyroscopic = cross(s.rates, spin);
  const axes = [0, 1, 2] as const;
  return [
    ...s.velocity,
    ...multiply(s.attitude, [0, ...s.rates]).map((c) => c / 2),
    ...axes.map((i) => (lift[i] + gravity[i] - p.drag * s.velocity[i] + force[i]) / p.mass),
    ...axes.map(
      (i) => (torque[i] - gyroscopic[i] - p.angularDrag * s.rates[i] + tip[i]) / p.inertia[i],
    ),
    ...s.rotors.map((speed, i) => (commands[i]! - speed) / p.motorLag),
  ];
}

/** One physics step of the bare airframe under fixed rotor speed commands. */
export function stepBody(
  p: QuadParams,
  s: RigidState,
  commands: Four,
  force: Vec3,
  dt: number,
  method: QuadInputs["integrator"] = "rk4",
): RigidState {
  const f = (x: readonly number[]) => derivative(p, x, commands, force);
  const next = unpack(integrate(method, f, pack(s), dt, POSITION_LIKE));
  return { ...next, attitude: normalize(next.attitude) };
}

export interface QuadGains {
  /** Attitude loop, angle error to rate setpoint. */
  attitude: { kp: number; ki: number };
  /** Rate loop, rate error to angular acceleration. */
  rate: { kp: number; ki: number; kd: number };
}

export interface QuadInputs extends BaseInputs {
  /** The axis the test signal steps; the other stays level. */
  axis: "roll" | "pitch";
  /** Height of the test signal's steps either side of level, radians. */
  amplitude: number;
  gains: QuadGains;
  /** The rotor that has failed, as an index into ROTORS, or null. */
  lostMotor: number | null;
}

/** Physics and control both run at 250 Hz: six steps per motor lag. */
const DT = 1 / 250;
const START_HEIGHT = 3;
/** The body touches the ground this far below its centre. */
const BODY_HEIGHT = 0.08;
/** Fastest turn the attitude loop may ask for, rad/s. */
const MAX_RATE = 6;
/** Low-pass time constant on the rate loop's derivative, which would otherwise amplify noise. */
const DERIVATIVE_LAG = 0.01;
/** Altitude hold: a critically damped PD at 2 rad/s. */
const HEIGHT_GAINS = { kp: 4, kd: 4 } as const;
/** Altitude hold stops compensating for tilt beyond this cosine, where thrust is mostly sideways. */
const MIN_TILT_COSINE = 0.5;

/** Level for the first second, then a square wave that spends equal time either side of level. */
const LEVEL_SECONDS = 1;
const HALF_PERIOD = 2;

/**
 * The test signal. It starts half way through its first plateau, so over one period the sideways
 * acceleration cancels in both velocity and position and the drone stays near its start.
 */
export function testSignal(t: number, amplitude: number): number {
  if (t < LEVEL_SECONDS) return 0;
  const phase = (t - LEVEL_SECONDS + HALF_PERIOD / 2) / HALF_PERIOD;
  return Math.floor(phase) % 2 === 0 ? amplitude : -amplitude;
}

const SETTLED_WITHIN = 0.05;

/**
 * Measures overshoot and 5 % settling time of each step the test signal makes, from the first
 * one after `start`, the setpoint it begins at.
 */
function createStepMeter(start: number) {
  let target = start;
  let from = start;
  let startedAt = 0;
  let peak = 0;
  let lastOutside = 0;
  let result = { overshoot: Number.NaN, settling: Number.NaN };
  return {
    /** The last finished step: overshoot as a share of its height, settling time in seconds. */
    get result() {
      return result;
    },
    update(t: number, setpoint: number, angle: number) {
      if (setpoint !== target) {
        const finished = target !== from && startedAt > 0;
        if (finished) {
          // A step that ends outside the band never settled.
          const settled = lastOutside < t - 2 * DT;
          result = {
            overshoot: Math.max(0, peak - 1),
            settling: settled ? lastOutside - startedAt : Number.NaN,
          };
        }
        [from, target, startedAt, peak, lastOutside] = [target, setpoint, t, 0, t];
      }
      if (target === from) return;
      const progress = (angle - from) / (target - from);
      peak = Math.max(peak, progress);
      if (Math.abs(progress - 1) > SETTLED_WITHIN) lastOutside = t;
    },
  };
}

export type QuadChannel =
  | "x"
  | "y"
  | "z"
  | "qw"
  | "qx"
  | "qy"
  | "qz"
  | "roll"
  | "pitch"
  | "yaw"
  | "rollTarget"
  | "pitchTarget"
  /** Body rate about the stepped axis, and what the attitude loop asks for, rad/s. */
  | "rate"
  | "rateTarget"
  /** Rotor thrusts in ROTORS order, N. */
  | "thrust1"
  | "thrust2"
  | "thrust3"
  | "thrust4"
  /** Of the test signal's last finished step; NaN before one, or if it never settled. */
  | "overshoot"
  | "settling"
  /** 1 once the drone has hit the ground, where the run ends. */
  | "crashed";

export function createQuadrotor(p: QuadParams = QUAD): SimModel<QuadInputs, QuadChannel> {
  const hover = hoverSpeed(p);
  const maxThrust = p.kThrust * p.maxSpeed ** 2;
  let body: RigidState = {
    position: [0, 0, START_HEIGHT],
    velocity: [0, 0, 0],
    attitude: [1, 0, 0, 0],
    rates: [0, 0, 0],
    rotors: [hover, hover, hover, hover],
  };
  let crashed = false;
  let axis: QuadInputs["axis"] = "roll";
  let setpoint = { roll: 0, pitch: 0 };
  let rateTarget: Vec3 = [0, 0, 0];

  const gyros = [createSensor(DT, 0), createSensor(DT, 0), createSensor(DT, 0)] as const;
  const measured: [number, number, number] = [0, 0, 0];
  const slope: [number, number, number] = [0, 0, 0];
  const attitudeIntegral: [number, number, number] = [0, 0, 0];
  const rateIntegral: [number, number, number] = [0, 0, 0];
  let meter = createStepMeter(0);
  let amplitude = 0;
  const axes = [0, 1, 2] as const;

  /** Rotor speed commands from the cascade: attitude error, rate setpoint, torque, mixer. */
  function control(dt: number, { gains }: QuadInputs): Four {
    // The rotation still to go, in body axes; twice its vector part is the small-angle error.
    const target = fromEuler(setpoint.roll, setpoint.pitch, 0);
    const [w, ...vector] = multiply(conjugate(body.attitude), target);
    const error = vector.map((c) => 2 * Math.sign(w || 1) * c) as unknown as Vec3;

    const demand = axes.map((i) => {
      const { attitude, rate } = gains;
      const wanted = attitude.kp * error[i] + attitude.ki * attitudeIntegral[i];
      const rateSetpoint = Math.min(MAX_RATE, Math.max(-MAX_RATE, wanted));
      const rateError = rateSetpoint - measured[i];
      return {
        rateSetpoint,
        rateError,
        // The D term acts on the measured rate, so setpoint steps do not kick it.
        torque:
          p.inertia[i] * (rate.kp * rateError + rate.ki * rateIntegral[i] - rate.kd * slope[i]),
      };
    });
    rateTarget = demand.map((d) => d.rateSetpoint) as unknown as Vec3;

    const [, , z] = body.position;
    const lift = HEIGHT_GAINS.kp * (START_HEIGHT - z) - HEIGHT_GAINS.kd * body.velocity[2];
    const tilt = Math.max(MIN_TILT_COSINE, rotate(body.attitude, [0, 0, 1])[2]);
    const wantedThrusts = mix(
      p,
      Math.max(0, (p.mass * (GRAVITY + lift)) / tilt),
      demand.map((d) => d.torque) as unknown as Vec3,
    );
    const thrusts = wantedThrusts.map((f) => Math.min(maxThrust, Math.max(0, f)));
    // Anti-windup: integrate only while no rotor is at a limit.
    if (thrusts.every((f, i) => f === wantedThrusts[i])) {
      for (const i of axes) {
        attitudeIntegral[i] += error[i] * dt;
        rateIntegral[i] += demand[i]!.rateError * dt;
      }
    }
    return thrusts.map((f) => Math.sqrt(f / p.kThrust)) as Four;
  }

  return {
    step(dt, inputs, rng, { t, force }) {
      if (crashed) return;
      const signal = testSignal(t, inputs.amplitude);
      if (inputs.axis !== axis || inputs.amplitude !== amplitude) {
        // The setpoint jumps too, but part way through a plateau: not a step to report.
        ({ axis, amplitude } = inputs);
        meter = createStepMeter(signal);
      }
      setpoint = { roll: 0, pitch: 0, [axis]: signal };
      meter.update(t, signal, toEuler(body.attitude)[axis]);

      for (const i of axes) {
        const reading = gyros[i].read(body.rates[i], inputs.faults.sensor, rng);
        // A lost or late reading keeps the last one.
        const next = reading ?? measured[i];
        slope[i] += (dt / (DERIVATIVE_LAG + dt)) * ((next - measured[i]) / dt - slope[i]);
        measured[i] = next;
      }
      const commands = control(dt, inputs);
      if (inputs.lostMotor !== null) commands[inputs.lostMotor] = 0;

      body = stepBody(p, body, commands, force, dt, inputs.integrator);
      if (body.position[2] <= BODY_HEIGHT) {
        crashed = true;
        body = {
          ...body,
          position: [body.position[0], body.position[1], BODY_HEIGHT],
          velocity: [0, 0, 0],
          rates: [0, 0, 0],
          rotors: [0, 0, 0, 0],
        };
      }
    },
    channels() {
      const [x, y, z] = body.position;
      const [qw, qx, qy, qz] = body.attitude;
      const [thrust1, thrust2, thrust3, thrust4] = body.rotors.map(
        (speed) => p.kThrust * speed * speed,
      ) as Four;
      const index = axis === "roll" ? 0 : 1;
      return {
        x,
        y,
        z,
        qw,
        qx,
        qy,
        qz,
        ...toEuler(body.attitude),
        rollTarget: setpoint.roll,
        pitchTarget: setpoint.pitch,
        rate: body.rates[index],
        rateTarget: rateTarget[index],
        thrust1,
        thrust2,
        thrust3,
        thrust4,
        ...meter.result,
        crashed: crashed ? 1 : 0,
      };
    },
  };
}

export const quadrotorDefinition: SimDefinition<QuadInputs, QuadChannel> = {
  dt: DT,
  sampleEvery: 5,
  inputs: {
    axis: "roll",
    amplitude: (15 * Math.PI) / 180,
    gains: { attitude: { kp: 6, ki: 0 }, rate: { kp: 20, ki: 10, kd: 0.2 } },
    lostMotor: null,
    integrator: "rk4",
    faults: NO_FAULTS,
  },
  create: () => createQuadrotor(),
};
