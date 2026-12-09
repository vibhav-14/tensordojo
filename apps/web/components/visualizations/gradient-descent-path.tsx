"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LiveStatus, Slider, Summary, useSvgId } from "./controls";
import {
  DEFAULT_BOWL,
  bowlLoss,
  descentPath,
  learningRateRegime,
  type Point,
  type Regime,
} from "./gradient-descent-math";
import { formatNumber, linearScale, round } from "./plot";
import { useAnnouncer } from "./use-announcer";
import { usePrefersReducedMotion } from "./use-reduced-motion";

const WIDTH = 360;
const HEIGHT = 230;
const PAD = 12;
// Equal units on both axes (34 px each), so the bowl's contours keep their true shape.
const X_DOMAIN: [number, number] = [-5, 5];
const Y_DOMAIN: [number, number] = [-3.2, 3.2];
const START: Point = { x: -4, y: 2 };
const MAX_STEPS = 40;
const PLAY_INTERVAL_MS = 350;
/** Below this loss the point sits on the minimum at any zoom we draw. */
const CONVERGED_LOSS = 1e-4;
/** Contour heights; on this bowl level c is an ellipse with semi-axes sqrt(2c) and sqrt(c / 2). */
const LEVELS = [0.5, 2, 4.5, 8, 12.5, 18];

const sx = linearScale(X_DOMAIN, [PAD, WIDTH - PAD]);
const sy = linearScale(Y_DOMAIN, [HEIGHT - PAD, PAD]);
const unitsToPx = (WIDTH - 2 * PAD) / (X_DOMAIN[1] - X_DOMAIN[0]);

const REGIME_TEXT: Record<Regime, string> = {
  smooth: "every step moves straight downhill",
  zigzag: "steps overshoot the valley floor but still shrink",
  bounce: "the steep coordinate keeps flipping sign at the same size, so the loss stops falling",
  diverge: "each step overshoots further than the last, so the descent diverges",
};

const fmtRate = (lr: number) => formatNumber(lr, 2);
const fmtPoint = (p: Point) => `(${formatNumber(p.x, 2)}, ${formatNumber(p.y, 2)})`;

function onChart(p: Point): boolean {
  return p.x >= X_DOMAIN[0] && p.x <= X_DOMAIN[1] && p.y >= Y_DOMAIN[0] && p.y <= Y_DOMAIN[1];
}

function isStop(p: Point): boolean {
  return bowlLoss(p, DEFAULT_BOWL) < CONVERGED_LOSS || !onChart(p);
}

/** How many steps playing takes before it stops: converged, off the chart, or out of steps. */
function stepsUntilStop(lr: number): number {
  const stop = descentPath(START, lr, MAX_STEPS, DEFAULT_BOWL).findIndex(
    (p, i) => i > 0 && isStop(p),
  );
  return stop === -1 ? MAX_STEPS : stop;
}

function describe(lr: number, path: Point[]): string {
  const current = path.at(-1)!;
  const steps = path.length - 1;
  const loss = bowlLoss(current, DEFAULT_BOWL);
  const start = formatNumber(bowlLoss(START, DEFAULT_BOWL), 2);
  const rate = `Learning rate ${fmtRate(lr)}: ${REGIME_TEXT[learningRateRegime(lr, DEFAULT_BOWL)]}.`;
  if (steps === 0) {
    return `${rate} The point starts at ${fmtPoint(START)} with loss ${start}. Take a step to see where it goes.`;
  }
  const where = onChart(current) ? `is at ${fmtPoint(current)}` : "has left the chart";
  const trend = loss < bowlLoss(START, DEFAULT_BOWL) ? "down" : "up";
  return (
    `${rate} After ${steps} step${steps === 1 ? "" : "s"} the point ${where} ` +
    `with loss ${formatNumber(loss, 2)}, ${trend} from ${start}.`
  );
}

/** Gradient descent on a quadratic bowl: pick a learning rate, then step or play the path. */
export default function GradientDescentPath() {
  const [lr, setLr] = useState(0.1);
  const [steps, setSteps] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const clipId = useSvgId();
  const titleId = useSvgId();
  const summaryId = useSvgId();

  const path = descentPath(START, lr, steps, DEFAULT_BOWL);
  const current = path.at(-1)!;
  const finished = steps >= MAX_STEPS || isStop(current);
  const summary = describe(lr, path);
  const { message, announce } = useAnnouncer(summary);

  useEffect(() => {
    if (!playing) return;
    if (finished) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setSteps((n) => n + 1);
      announce();
    }, PLAY_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [playing, finished, steps, announce]);

  // A new rate starts a new descent; the slider itself is not announced.
  const changeRate = (next: number) => {
    setLr(next);
    setSteps(0);
    setPlaying(false);
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
    } else if (reducedMotion) {
      // No animation for reduced motion: jump straight to where playing would stop.
      setSteps(stepsUntilStop(lr));
    } else {
      if (finished) setSteps(0);
      setPlaying(true);
    }
    announce();
  };

  // aria-disabled rather than disabled, and Reset never disabled, so the focused button never
  // vanishes from the tab order under a keyboard user.
  const stepDisabled = finished || playing;

  const reset = () => {
    setPlaying(false);
    setSteps(0);
    announce();
  };

  return (
    // relative: keeps sr-only (absolutely positioned) text inside a scrolling pane.
    <div className="relative flex flex-col gap-4">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={titleId}
        aria-describedby={summaryId}
        className="h-auto w-full rounded-md border border-border bg-bg"
      >
        <title id={titleId}>
          Contours of the bowl f(x, y) = (x² + 4y²) / 2 with the gradient descent path
        </title>
        <defs>
          <clipPath id={clipId}>
            <rect x={PAD} y={PAD} width={WIDTH - 2 * PAD} height={HEIGHT - 2 * PAD} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <line x1={PAD} x2={WIDTH - PAD} y1={sy(0)} y2={sy(0)} stroke="var(--border)" />
          <line x1={sx(0)} x2={sx(0)} y1={PAD} y2={HEIGHT - PAD} stroke="var(--border)" />
          {LEVELS.map((c) => (
            <ellipse
              key={c}
              cx={sx(0)}
              cy={sy(0)}
              rx={round(Math.sqrt(2 * c) * unitsToPx)}
              ry={round(Math.sqrt(c / 2) * unitsToPx)}
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth={1}
            />
          ))}
          <path
            d={`M${sx(0) - 5} ${sy(0)} h10 M${sx(0)} ${sy(0) - 5} v10`}
            stroke="var(--verdict-accepted)"
            strokeWidth={2}
          />
          <polyline
            points={path.map((p) => `${round(sx(p.x))},${round(sy(p.y))}`).join(" ")}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={1.75}
            strokeLinejoin="round"
          />
          {path.map((p, i) => (
            <circle
              key={i}
              cx={round(sx(p.x))}
              cy={round(sy(p.y))}
              r={i === path.length - 1 ? 5 : 2.5}
              fill={i === path.length - 1 ? "var(--accent)" : "var(--bg)"}
              stroke="var(--accent)"
              strokeWidth={1.5}
            />
          ))}
        </g>
      </svg>

      <Slider
        label="Learning rate"
        value={lr}
        min={0.01}
        max={0.6}
        step={0.01}
        onChange={changeRate}
        format={fmtRate}
      />

      <div role="group" aria-label="Descent controls" className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          aria-disabled={stepDisabled || undefined}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          onClick={() => {
            if (stepDisabled) return;
            setSteps((n) => n + 1);
            announce();
          }}
        >
          Step
        </Button>
        {/* One button whose label changes, so focus stays put when play starts or stops. */}
        <Button size="sm" variant="secondary" onClick={togglePlay}>
          {playing ? "Pause" : finished ? "Replay" : "Play"}
        </Button>
        <Button size="sm" variant="ghost" onClick={reset}>
          Reset
        </Button>
        <span className="ml-auto font-mono text-xs text-fg-muted tabular-nums">
          step {steps} / {MAX_STEPS}
        </span>
      </div>

      <Summary id={summaryId}>{summary}</Summary>
      <LiveStatus message={message} />
    </div>
  );
}
