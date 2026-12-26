"use client";

import { SegmentedControl } from "@/components/visualizations/controls";
import { formatNumber } from "@/components/visualizations/plot";
import { Button } from "@/components/ui/button";
import type { SimClient, SimSnapshot } from "../engine/client";
import { SPEEDS, type Speed } from "../engine/loop";
import type { BaseInputs } from "../engine/model";

const SPEED_LABELS: Record<Speed, string> = { 0.25: "¼×", 1: "1×", 4: "4×" };
const SPEED_OPTIONS = SPEEDS.map((speed) => ({ value: String(speed), label: SPEED_LABELS[speed] }));

/** Play, pause, step, reset, speed and the noise seed. */
export function Transport<I extends BaseInputs, K extends string>({
  client,
  snapshot: { playing, speed, seed, sample },
  onAction,
}: {
  client: SimClient<I, K>;
  snapshot: SimSnapshot<I, K>;
  onAction: () => void;
}) {
  const act = (action: () => void) => () => {
    action();
    onAction();
  };
  return (
    <div
      role="group"
      aria-label="Playback"
      className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-lg border border-border bg-surface p-3"
    >
      <div className="flex flex-wrap gap-2">
        <Button size="sm" className="w-20" onClick={act(playing ? client.pause : client.play)}>
          {playing ? "Pause" : "Play"}
        </Button>
        <Button size="sm" variant="secondary" onClick={act(client.step)}>
          Step
        </Button>
        <Button size="sm" variant="secondary" onClick={act(() => client.reset())}>
          Reset
        </Button>
        <Button size="sm" variant="secondary" onClick={act(() => client.reset(seed + 1))}>
          New noise
        </Button>
      </div>
      <SegmentedControl
        legend="Speed"
        value={String(speed)}
        options={SPEED_OPTIONS}
        onChange={(value) => act(() => client.setSpeed(Number(value) as Speed))()}
      />
      <dl className="ml-auto flex gap-4 text-sm">
        <div>
          <dt className="text-xs text-fg-muted">Time</dt>
          <dd className="w-16 font-mono tabular-nums">{formatNumber(sample?.t ?? 0, 2)} s</dd>
        </div>
        <div>
          <dt className="text-xs text-fg-muted">Noise seed</dt>
          <dd className="font-mono tabular-nums">{seed}</dd>
        </div>
      </dl>
    </div>
  );
}
