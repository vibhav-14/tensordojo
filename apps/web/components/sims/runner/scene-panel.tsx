"use client";

import { Component, Suspense, useId, useRef, useState, type ReactNode } from "react";
import { SegmentedControl } from "@/components/visualizations/controls";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { BaseInputs } from "../engine/model";
import type { CameraApi, CameraView } from "../stage/stage";
import { hasWebGL2 } from "../stage/webgl";
import type { SceneProps, SimUi } from "./sim-ui";

/** One press of a camera button. */
const TURN = Math.PI / 12;
const ZOOM = 1.25;

const CAMERA_MOVES: { label: string; glyph: string; move: (camera: CameraApi) => void }[] = [
  { label: "Turn the camera left", glyph: "←", move: (c) => c.orbit(-TURN, 0) },
  { label: "Turn the camera right", glyph: "→", move: (c) => c.orbit(TURN, 0) },
  { label: "Raise the camera", glyph: "↑", move: (c) => c.orbit(0, TURN) },
  { label: "Lower the camera", glyph: "↓", move: (c) => c.orbit(0, -TURN) },
  { label: "Zoom in", glyph: "+", move: (c) => c.zoom(1 / ZOOM) },
  { label: "Zoom out", glyph: "−", move: (c) => c.zoom(ZOOM) },
];

/** Reports a scene that fails to load or start, so the panel can fall back to its message. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

type Failure = "unsupported" | "stopped";

const FAILURE_TEXT: Record<Failure, string> = {
  unsupported: "This browser cannot show the 3-D view, because WebGL 2 is off or missing.",
  stopped: "The 3-D view stopped. Reload the page to try it again.",
};

/** The 3-D view with its camera controls, or a message when the browser cannot draw it. */
export function ScenePanel<I extends BaseInputs, K extends string>({
  ui: { Scene, sceneLabel, sceneText, views },
  ...scene
}: { ui: SimUi<I, K> } & Omit<SceneProps<I, K>, "view" | "cameraRef" | "onContextLost">) {
  // Decided before three.js is asked for, so a browser without WebGL never downloads it.
  const [failure, setFailure] = useState<Failure | null>(() =>
    hasWebGL2() ? null : "unsupported",
  );
  const [view, setView] = useState<CameraView>("orbit");
  const camera = useRef<CameraApi>(null);
  const textId = useId();
  const stopped = () => setFailure("stopped");

  return (
    <section
      aria-label="3-D view"
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-surface p-3"
    >
      {failure ? (
        <div className="flex h-40 flex-col items-center justify-center gap-1 rounded-md border border-border bg-bg p-4 text-center text-sm text-fg-muted">
          <p className="font-medium text-fg">{FAILURE_TEXT[failure]}</p>
          <p>The simulation still runs: follow it in the plots and the readout.</p>
        </div>
      ) : (
        <>
          <div
            role="img"
            aria-label={sceneLabel}
            aria-describedby={textId}
            className="h-72 overflow-hidden rounded-md border border-border sm:h-96"
          >
            <SceneBoundary onError={stopped}>
              <Suspense fallback={<Skeleton className="size-full" />}>
                <Scene {...scene} view={view} cameraRef={camera} onContextLost={stopped} />
              </Suspense>
            </SceneBoundary>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SegmentedControl
              legend="Camera"
              value={view}
              options={(["orbit", "follow", "onboard"] as const).map((value) => ({
                value,
                label: views[value],
              }))}
              onChange={setView}
            />
            <div role="group" aria-label="Move the camera" className="flex flex-wrap gap-1.5">
              {CAMERA_MOVES.map(({ label, glyph, move }) => (
                <Button
                  key={label}
                  size="sm"
                  variant="secondary"
                  className="w-8 px-0"
                  aria-label={label}
                  disabled={view === "onboard"}
                  onClick={() => camera.current && move(camera.current)}
                >
                  {glyph}
                </Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => camera.current?.home()}>
                Reset view
              </Button>
            </div>
          </div>
        </>
      )}
      <p id={textId} className="text-sm leading-relaxed text-fg-muted">
        {sceneText}
      </p>
    </section>
  );
}
