"use client";

import { lazy } from "react";
import { SegmentedControl, Slider } from "@/components/visualizations/controls";
import {
  degrees,
  DEGREES_PER_RADIAN,
  degreesPerSecond,
  metres,
  milliseconds,
  newtons,
  percent,
  plain,
  radians,
  seconds,
} from "../runner/format";
import { SimRunner } from "../runner/sim-runner";
import type { ControlsProps, SimUi } from "../runner/sim-ui";
import { quadrotorDefinition, ROTORS, type QuadChannel, type QuadInputs } from "./model";

const AXES: { value: QuadInputs["axis"]; label: string }[] = [
  { value: "roll", label: "Roll" },
  { value: "pitch", label: "Pitch" },
];

const ALL_WORKING = "none";
const MOTORS = [
  { value: ALL_WORKING, label: "None" },
  ...ROTORS.map(({ name }, i) => ({
    value: String(i),
    label: name[0]!.toUpperCase() + name.slice(1),
  })),
];

function QuadControls({ inputs, setInputs, onAction }: ControlsProps<QuadInputs>) {
  const { gains, axis, amplitude, lostMotor } = inputs;
  const setAttitude = (patch: Partial<typeof gains.attitude>) =>
    setInputs({ gains: { ...gains, attitude: { ...gains.attitude, ...patch } } });
  const setRate = (patch: Partial<typeof gains.rate>) =>
    setInputs({ gains: { ...gains, rate: { ...gains.rate, ...patch } } });
  return (
    <>
      <SegmentedControl
        legend="Axis to step"
        value={axis}
        options={AXES}
        onChange={(value) => {
          setInputs({ axis: value });
          onAction();
        }}
      />
      <Slider
        label="Step size"
        value={amplitude}
        min={0}
        max={radians(30)}
        step={radians(1)}
        format={degrees}
        onChange={(value) => setInputs({ amplitude: value })}
      />
      <Slider
        label="Attitude Kp, 1/s"
        value={gains.attitude.kp}
        min={0}
        max={25}
        step={0.5}
        format={plain(1)}
        onChange={(kp) => setAttitude({ kp })}
      />
      <Slider
        label="Attitude Ki, 1/s²"
        value={gains.attitude.ki}
        min={0}
        max={20}
        step={0.5}
        format={plain(1)}
        onChange={(ki) => setAttitude({ ki })}
      />
      <Slider
        label="Rate Kp, 1/s"
        value={gains.rate.kp}
        min={0}
        max={60}
        step={1}
        format={plain(0)}
        onChange={(kp) => setRate({ kp })}
      />
      <Slider
        label="Rate Ki, 1/s²"
        value={gains.rate.ki}
        min={0}
        max={100}
        step={2}
        format={plain(0)}
        onChange={(ki) => setRate({ ki })}
      />
      <Slider
        label="Rate Kd"
        value={gains.rate.kd}
        min={0}
        max={1}
        step={0.05}
        format={plain(2)}
        onChange={(kd) => setRate({ kd })}
      />
      <SegmentedControl
        legend="Lost motor"
        value={lostMotor === null ? ALL_WORKING : String(lostMotor)}
        options={MOTORS}
        onChange={(value) => {
          setInputs({ lostMotor: value === ALL_WORKING ? null : Number(value) });
          onAction();
        }}
      />
    </>
  );
}

const ui: SimUi<QuadInputs, QuadChannel> = {
  key: "quadrotor-attitude",
  definition: quadrotorDefinition,
  Scene: lazy(() => import("./scene")),
  sceneLabel: "Quadrotor drone holding its height while it tilts from side to side",
  sceneText:
    "A drone flies three metres up, drawn at three times its size. The amber ring is the tilt the controller is asked for and the drone should line up with it. Blue arrows are the four rotor thrusts, a red arrow is the wind, green dots are the path flown, and a rotor turns red when its motor is lost. Red, green and blue bars are the drone's forward, left and up axes. Only its tilt and height are controlled, so wind carries it away: Follow drone keeps it in view.",
  views: { orbit: "Orbit", follow: "Follow drone", onboard: "Onboard" },
  Controls: QuadControls,
  faults: {
    sensor: "Sensor faults act on the three gyros that feed the rate loop",
    bias: { min: radians(-30), max: radians(30), step: radians(1), format: degreesPerSecond },
    noise: { min: 0, max: radians(60), step: radians(2), format: degreesPerSecond },
    delay: { min: 0, max: 0.1, step: 0.004, format: milliseconds },
    force: {
      label: "Steady wind, +y",
      min: -3,
      max: 3,
      step: 0.5,
      format: newtons,
      direction: [0, 1, 0],
    },
    gust: { label: "Send a gust", force: [3, 4, 0], duration: 0.6 },
  },
  plots: [
    {
      title: "Roll",
      unit: "degrees",
      scale: DEGREES_PER_RADIAN,
      minSpan: 20,
      series: [
        { channel: "roll", label: "Angle", tone: "accent", style: "line" },
        { channel: "rollTarget", label: "Setpoint", tone: "amber", style: "dashed" },
      ],
    },
    {
      title: "Pitch",
      unit: "degrees",
      scale: DEGREES_PER_RADIAN,
      minSpan: 20,
      series: [
        { channel: "pitch", label: "Angle", tone: "accent", style: "line" },
        { channel: "pitchTarget", label: "Setpoint", tone: "amber", style: "dashed" },
      ],
    },
    {
      title: "Rate about the stepped axis",
      unit: "degrees/s",
      scale: DEGREES_PER_RADIAN,
      minSpan: 50,
      series: [
        { channel: "rate", label: "Rate", tone: "accent", style: "line" },
        { channel: "rateTarget", label: "Setpoint", tone: "amber", style: "dashed" },
      ],
    },
    {
      title: "Height",
      unit: "m",
      minSpan: 1,
      series: [{ channel: "z", label: "Height", tone: "accent", style: "line" }],
    },
  ],
  readouts: [
    { label: "State", value: (c) => (c.crashed ? "On the ground" : "Flying") },
    { label: "Roll", value: (c) => degrees(c.roll) },
    { label: "Roll setpoint", value: (c) => degrees(c.rollTarget) },
    { label: "Pitch", value: (c) => degrees(c.pitch) },
    { label: "Pitch setpoint", value: (c) => degrees(c.pitchTarget) },
    { label: "Yaw", value: (c) => degrees(c.yaw) },
    { label: "Height", value: (c) => metres(c.z) },
    { label: "Overshoot, last step", value: (c) => percent(c.overshoot) },
    { label: "Settling to 5 %, last step", value: (c) => seconds(c.settling) },
    ...(["thrust1", "thrust2", "thrust3", "thrust4"] as const).map((channel, i) => ({
      label: `Thrust, ${ROTORS[i]!.name}`,
      value: (c: Record<QuadChannel, number>) => newtons(c[channel]),
    })),
  ],
  describe: (c, { lostMotor }) =>
    (lostMotor === null ? "" : `The ${ROTORS[lostMotor]!.name} motor is lost. `) +
    (c.crashed
      ? `The drone is on the ground. ${lostMotor === null ? "Reset" : "Set the lost motor to None and reset"} to fly again.`
      : `Roll ${degrees(c.roll)}, pitch ${degrees(c.pitch)}, height ${metres(c.z)}.`),
};

export default function QuadrotorSim() {
  return <SimRunner ui={ui} />;
}
