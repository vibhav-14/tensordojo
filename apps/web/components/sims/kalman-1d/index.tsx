"use client";

import { lazy } from "react";
import { Slider } from "@/components/visualizations/controls";
import { formatNumber } from "@/components/visualizations/plot";
import { metres, milliseconds, newtons, percent, plain } from "../runner/format";
import { SimRunner } from "../runner/sim-runner";
import type { ControlsProps, SimUi } from "../runner/sim-ui";
import { CART, kalmanDefinition, type KalmanChannel, type KalmanInputs } from "./model";

function KalmanControls({
  inputs: { processNoise, measurementNoise },
  setInputs,
}: ControlsProps<KalmanInputs>) {
  return (
    <>
      <p className="text-sm text-fg-muted">
        What the filter believes about the noise. In truth the cart&apos;s process noise is{" "}
        {CART.processNoise} m/s per √s and the sensor&apos;s standard deviation is{" "}
        {CART.measurementNoise} m.
      </p>
      <Slider
        label="Process noise √Q"
        value={processNoise}
        min={0.02}
        max={2}
        step={0.02}
        format={(value) => `${formatNumber(value, 2)} m/s per √s`}
        onChange={(value) => setInputs({ processNoise: value })}
      />
      <Slider
        label="Measurement noise √R"
        value={measurementNoise}
        min={0.05}
        max={2}
        step={0.05}
        format={metres}
        onChange={(value) => setInputs({ measurementNoise: value })}
      />
    </>
  );
}

const ui: SimUi<KalmanInputs, KalmanChannel> = {
  key: "kalman-1d",
  definition: kalmanDefinition,
  Scene: lazy(() => import("./scene")),
  sceneLabel: "Cart on a rail with the filter's estimate of where it is",
  sceneText:
    "The blue cart moves back and forth on a rail. Pink balls are its last noisy position readings, and the amber outline is where the filter thinks the cart is. The amber ellipsoid is the filter's 2σ uncertainty: its length along the rail is position, its width across the rail is velocity (1 m for 1 m/s), and its tilt shows that the two errors go together.",
  views: { orbit: "Orbit", follow: "Follow cart", onboard: "On the cart" },
  Controls: KalmanControls,
  faults: {
    sensor: "Sensor faults act on the position readings, which arrive ten times a second",
    bias: { min: -2, max: 2, step: 0.1, format: metres },
    noise: { min: 0, max: 2, step: 0.1, format: metres },
    delay: { min: 0, max: 1, step: 0.1, format: milliseconds },
    force: {
      label: "Steady push along the rail",
      min: -1,
      max: 1,
      step: 0.1,
      format: newtons,
      direction: [1, 0, 0],
    },
    gust: { label: "Push the cart", force: [4, 0, 0], duration: 0.6 },
  },
  plots: [
    {
      title: "Position",
      unit: "m",
      minSpan: 2,
      series: [
        { channel: "measurement", label: "Readings", tone: "pink", style: "dots" },
        { channel: "position", label: "Truth", tone: "accent", style: "line" },
        { channel: "estimate", label: "Estimate", tone: "amber", style: "dashed" },
      ],
      band: { center: "estimate", sigma: "sigma", label: "±2σ", tone: "amber" },
    },
    {
      title: "Estimate minus truth",
      unit: "m",
      minSpan: 1,
      series: [{ channel: "error", label: "Error", tone: "accent", style: "line" }],
      band: { center: "zero", sigma: "sigma", label: "±2σ", tone: "amber" },
    },
  ],
  readouts: [
    { label: "True position", value: (c) => metres(c.position) },
    { label: "Estimated position", value: (c) => metres(c.estimate) },
    { label: "Error", value: (c) => metres(c.error) },
    { label: "Position σ", value: (c) => metres(c.sigma) },
    { label: "Kalman gain, position", value: (c) => plain(3)(c.gain) },
    { label: "Velocity estimate", value: (c) => `${plain(2)(c.velocityEstimate)} m/s` },
    { label: "Truth inside ±2σ so far", value: (c) => percent(c.inBand) },
  ],
  describe: (c) =>
    `The cart is at ${metres(c.position)} and the filter says ${metres(c.estimate)}, ` +
    `plus or minus ${metres(2 * c.sigma)}. ` +
    (Number.isNaN(c.inBand)
      ? ""
      : `The truth has been inside that band ${percent(c.inBand)} of the time.`),
};

export default function KalmanSim() {
  return <SimRunner ui={ui} />;
}
