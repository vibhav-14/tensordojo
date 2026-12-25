"use client";

import { useId, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { LiveStatus } from "@/components/visualizations/controls";
import { formatNumber } from "@/components/visualizations/plot";
import { useAnnouncer } from "@/components/visualizations/use-announcer";
import { VisualizationSkeleton } from "@/components/visualizations/visualization-skeleton";
import { HISTORY_SECONDS, type SimClient } from "../engine/client";
import type { BaseInputs } from "../engine/model";
import { FaultControls } from "./fault-controls";
import { LinePlot } from "./line-plot";
import { ScenePanel } from "./scene-panel";
import type { SimUi } from "./sim-ui";
import { Transport } from "./transport";
import { useSimClient } from "./use-sim-client";

/** A whole simulation: scene, playback, plots, readout, parameters and faults. */
export function SimRunner<I extends BaseInputs, K extends string>({ ui }: { ui: SimUi<I, K> }) {
  const client = useSimClient(ui.key, ui.definition);
  return client ? <RunningSim ui={ui} client={client} /> : <VisualizationSkeleton />;
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-surface p-4"
    >
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function RunningSim<I extends BaseInputs, K extends string>({
  ui,
  client,
}: {
  ui: SimUi<I, K>;
  client: SimClient<I, K>;
}) {
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const { inputs, sample, playing, speed, failed } = snapshot;
  const status = sample
    ? `${playing ? "Playing" : "Paused"} at ${formatNumber(sample.t, 1)} seconds, ` +
      `${speed} times real speed. ${ui.describe(sample.channels, inputs)}`
    : "";
  const { message, announce } = useAnnouncer(status);

  if (failed) {
    return (
      <p role="alert" className="text-sm text-fg-muted">
        The simulation stopped because of an error. Reload the page to start it again.
      </p>
    );
  }
  const controls = { inputs, setInputs: client.setInputs, onAction: announce };
  return (
    <div className="relative grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <ScenePanel ui={ui} client={client} inputs={inputs} onAction={announce} />
        <Transport client={client} snapshot={snapshot} onAction={announce} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ui.plots.map((plot) => (
            <LinePlot key={plot.title} client={client} plot={plot} seconds={HISTORY_SECONDS} />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <Panel title="Readout">
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
            {ui.readouts.map(({ label, value }) => (
              <div key={label} className="contents">
                <dt className="text-fg-muted">{label}</dt>
                <dd className="text-right font-mono tabular-nums">
                  {sample ? value(sample.channels, inputs) : "…"}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel title="Parameters">
          <ui.Controls {...controls} />
          <Button
            size="sm"
            variant="ghost"
            className="self-start"
            onClick={() => {
              client.setInputs(ui.definition.inputs);
              announce();
            }}
          >
            Restore defaults
          </Button>
        </Panel>
        <Panel title="Faults">
          <FaultControls
            ui={ui.faults}
            {...controls}
            // The fault hooks are the part of its inputs every sim shares.
            setInputs={(patch) => client.setInputs(patch as Partial<I>)}
            onGust={client.startGust}
          />
        </Panel>
      </div>
      <LiveStatus message={message} />
    </div>
  );
}
