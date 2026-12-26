"use client";

import { SegmentedControl, Slider } from "@/components/visualizations/controls";
import { formatNumber } from "@/components/visualizations/plot";
import { Button } from "@/components/ui/button";
import { NO_FAULTS, type Gust, type SensorFaults, type Vec3 } from "../engine/faults";
import type { Integrator } from "../engine/integrators";
import type { BaseInputs } from "../engine/model";
import type { FaultUi, Range } from "./sim-ui";

const DROPOUT: Range = {
  min: 0,
  max: 1,
  step: 0.05,
  format: (value) => `${formatNumber(value * 100, 0)} %`,
};

const INTEGRATORS: { value: Integrator; label: string }[] = [
  { value: "rk4", label: "Runge-Kutta 4" },
  { value: "semi-implicit-euler", label: "Semi-implicit Euler" },
];

/** What can go wrong: sensor faults, a steady push, a gust. Then the integrator. */
export function FaultControls({
  ui,
  inputs: { faults, integrator },
  setInputs,
  onGust,
  onAction,
}: {
  ui: FaultUi;
  inputs: BaseInputs;
  setInputs: (patch: Partial<BaseInputs>) => void;
  onGust: (gust: Gust) => void;
  onAction: () => void;
}) {
  const setSensor = (patch: Partial<SensorFaults>) =>
    setInputs({ faults: { ...faults, sensor: { ...faults.sensor, ...patch } } });
  const { direction, label: forceLabel, ...forceRange } = ui.force;
  const force = faults.disturbance.reduce((sum, c, i) => sum + c * direction[i]!, 0);
  return (
    <>
      <p className="text-sm text-fg-muted">
        {ui.sensor}. Every fault acts from the moment you set it.
      </p>
      <Slider
        label="Bias"
        value={faults.sensor.bias}
        {...ui.bias}
        onChange={(bias) => setSensor({ bias })}
      />
      <Slider
        label="Extra noise"
        value={faults.sensor.noise}
        {...ui.noise}
        onChange={(noise) => setSensor({ noise })}
      />
      <Slider
        label="Dropout"
        value={faults.sensor.dropout}
        {...DROPOUT}
        onChange={(dropout) => setSensor({ dropout })}
      />
      <Slider
        label="Delay"
        value={faults.sensor.delay}
        {...ui.delay}
        onChange={(delay) => setSensor({ delay })}
      />
      <Slider
        label={forceLabel}
        value={force}
        {...forceRange}
        onChange={(size) =>
          setInputs({
            faults: { ...faults, disturbance: direction.map((c) => c * size) as unknown as Vec3 },
          })
        }
      />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            onGust({ force: ui.gust.force, duration: ui.gust.duration });
            onAction();
          }}
        >
          {ui.gust.label}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setInputs({ faults: NO_FAULTS });
            onAction();
          }}
        >
          Clear faults
        </Button>
      </div>
      <SegmentedControl
        legend="Integrator"
        value={integrator}
        options={INTEGRATORS}
        onChange={(value) => {
          setInputs({ integrator: value });
          onAction();
        }}
      />
    </>
  );
}
