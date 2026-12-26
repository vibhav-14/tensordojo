"use client";

import { lazy } from "react";
import { SegmentedControl, Slider } from "@/components/visualizations/controls";
import {
  degrees,
  DEGREES_PER_RADIAN,
  metres,
  milliseconds,
  newtonMetres,
  newtons,
  plain,
  radians,
} from "../runner/format";
import { SimRunner } from "../runner/sim-runner";
import type { ControlsProps, SimUi } from "../runner/sim-ui";
import {
  armDefinition,
  TARGET_LIMIT,
  TARGET_STEP,
  type ArmChannel,
  type ArmInputs,
  type Elbow,
} from "./model";

const ELBOWS: { value: Elbow; label: string }[] = [
  { value: "up", label: "Elbow up" },
  { value: "down", label: "Elbow down" },
];

function ArmControls({ inputs, setInputs, onAction }: ControlsProps<ArmInputs>) {
  const { target, gains, elbow } = inputs;
  const [x, y] = target;
  const range = { min: -TARGET_LIMIT, max: TARGET_LIMIT, step: TARGET_STEP, format: metres };
  const setGains = (patch: Partial<typeof gains>) => setInputs({ gains: { ...gains, ...patch } });
  return (
    <>
      <Slider
        label="Target x"
        value={x}
        {...range}
        onChange={(value) => setInputs({ target: [value, y] })}
      />
      <Slider
        label="Target y"
        value={y}
        {...range}
        onChange={(value) => setInputs({ target: [x, value] })}
      />
      <SegmentedControl
        legend="Inverse kinematics solution"
        value={elbow}
        options={ELBOWS}
        onChange={(value) => {
          setInputs({ elbow: value });
          onAction();
        }}
      />
      <Slider
        label="Kp, N·m/rad"
        value={gains.kp}
        min={0}
        max={200}
        step={5}
        format={plain(0)}
        onChange={(kp) => setGains({ kp })}
      />
      <Slider
        label="Ki, N·m/(rad·s)"
        value={gains.ki}
        min={0}
        max={200}
        step={5}
        format={plain(0)}
        onChange={(ki) => setGains({ ki })}
      />
      <Slider
        label="Kd, N·m·s/rad"
        value={gains.kd}
        min={0}
        max={40}
        step={1}
        format={plain(0)}
        onChange={(kd) => setGains({ kd })}
      />
    </>
  );
}

const ui: SimUi<ArmInputs, ArmChannel> = {
  key: "two-link-arm",
  definition: armDefinition,
  Scene: lazy(() => import("./scene")),
  sceneLabel: "Two-link robot arm on a table, reaching for a target",
  sceneText:
    "A two-link arm turns on a horizontal table. The pink ball is the target: drag it, or use the target sliders. The ring marks everywhere the tip can reach, and the green dots show where the tip has been. Red, green and blue bars are the x, y and z axes of the base and the tip.",
  views: { orbit: "Orbit", follow: "Follow tip", onboard: "On the arm" },
  Controls: ArmControls,
  faults: {
    sensor: "Sensor faults act on both joint encoders",
    bias: { min: radians(-10), max: radians(10), step: radians(0.5), format: degrees },
    noise: { min: 0, max: radians(5), step: radians(0.25), format: degrees },
    delay: { min: 0, max: 0.1, step: 0.01, format: milliseconds },
    force: {
      label: "Steady push on the tip, +y",
      min: -4,
      max: 4,
      step: 0.5,
      format: newtons,
      direction: [0, 1, 0],
    },
    gust: { label: "Push the tip", force: [0, 20, 0], duration: 0.4 },
  },
  plots: [
    {
      title: "Joint 1 angle",
      unit: "degrees",
      scale: DEGREES_PER_RADIAN,
      minSpan: 10,
      series: [
        { channel: "q1", label: "Angle", tone: "accent", style: "line" },
        { channel: "q1Target", label: "Target from IK", tone: "amber", style: "dashed" },
      ],
    },
    {
      title: "Joint 2 angle",
      unit: "degrees",
      scale: DEGREES_PER_RADIAN,
      minSpan: 10,
      series: [
        { channel: "q2", label: "Angle", tone: "accent", style: "line" },
        { channel: "q2Target", label: "Target from IK", tone: "amber", style: "dashed" },
      ],
    },
    {
      title: "Joint torque",
      unit: "N·m",
      minSpan: 2,
      series: [
        { channel: "torque1", label: "Joint 1", tone: "accent", style: "line" },
        { channel: "torque2", label: "Joint 2", tone: "amber", style: "line" },
      ],
    },
    {
      title: "Tip error",
      unit: "m",
      minSpan: 0.1,
      series: [{ channel: "tipError", label: "Distance to target", tone: "accent", style: "line" }],
    },
  ],
  readouts: [
    { label: "Target", value: (_, { target: [x, y] }) => `${plain(2)(x)}, ${metres(y)}` },
    { label: "Tip (forward kinematics)", value: (c) => `${plain(2)(c.tipX)}, ${metres(c.tipY)}` },
    { label: "Tip error", value: (c) => metres(c.tipError) },
    { label: "Joint 1", value: (c) => degrees(c.q1) },
    { label: "Joint 1 target", value: (c) => degrees(c.q1Target) },
    { label: "Joint 2", value: (c) => degrees(c.q2) },
    { label: "Joint 2 target", value: (c) => degrees(c.q2Target) },
    { label: "Torque, joint 1", value: (c) => newtonMetres(c.torque1) },
    { label: "Torque, joint 2", value: (c) => newtonMetres(c.torque2) },
    { label: "Target in reach", value: (c) => (c.reachable ? "Yes" : "No") },
  ],
  describe: (c, { target: [x, y], elbow }) =>
    `The target is at x ${metres(x)}, y ${metres(y)}, elbow ${elbow}. ` +
    (c.reachable ? "" : "It is out of reach, so the arm points at it. ") +
    `The tip is ${metres(c.tipError)} from the target.`,
};

export default function TwoLinkArmSim() {
  return <SimRunner ui={ui} />;
}
