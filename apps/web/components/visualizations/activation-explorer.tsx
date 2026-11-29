"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { ACTIVATIONS, type ActivationId } from "./activation-math";
import { LiveStatus, SegmentedControl, Slider, Summary, useSvgId } from "./controls";
import { formatNumber, functionPath, linearScale, round } from "./plot";
import { useAnnouncer } from "./use-announcer";

const WIDTH = 360;
const HEIGHT = 230;
const PAD = { left: 30, right: 10, top: 10, bottom: 24 };
const X_DOMAIN: [number, number] = [-5, 5];
const Y_DOMAIN: [number, number] = [-2, 3];
const X_TICKS = [-4, -2, 0, 2, 4];
const Y_TICKS = [-1, 0, 1, 2, 3];
const SAMPLES = 160;
/** Half-width, in x units, of the tangent segment drawn through the marker. */
const TANGENT_REACH = 1.6;
/**
 * Opacity of the curves that are not focused. Lower fades the light-theme curve tokens below
 * 3:1 against the background (about 2.4:1 at 0.55); 0.8 keeps every one at 3.8:1 or more.
 */
const DIMMED_OPACITY = 0.8;
/** The leaky slope's range. The problem allows any alpha >= 0; past 1 is where max(x, ax) fails. */
const ALPHA_MAX = 3;

const sx = linearScale(X_DOMAIN, [PAD.left, WIDTH - PAD.right]);
const sy = linearScale(Y_DOMAIN, [HEIGHT - PAD.bottom, PAD.top]);

type MarkerShape = "circle" | "square" | "triangle" | "diamond";

// Colour, dash pattern and marker shape all differ, so the curves stay apart without colour.
const STYLE: Record<ActivationId, { color: string; dash?: string; marker: MarkerShape }> = {
  sigmoid: { color: "var(--accent)", marker: "circle" },
  tanh: { color: "var(--easy)", dash: "7 4", marker: "square" },
  relu: { color: "var(--medium)", dash: "2 4", marker: "triangle" },
  "leaky-relu": { color: "var(--verdict-error)", dash: "11 4 2 4", marker: "diamond" },
};

/** A filled marker of radius r centred on (cx, cy). */
function Marker({
  shape,
  cx,
  cy,
  r,
  color,
}: {
  shape: MarkerShape;
  cx: number;
  cy: number;
  r: number;
  color: string;
}) {
  const props = { fill: color, stroke: "var(--bg)", strokeWidth: 1.5, "data-marker": shape };
  switch (shape) {
    case "circle":
      return <circle cx={cx} cy={cy} r={r} {...props} />;
    case "square":
      return <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} {...props} />;
    case "triangle":
      return (
        <polygon
          points={`${cx},${cy - r * 1.2} ${cx + r * 1.1},${cy + r} ${cx - r * 1.1},${cy + r}`}
          {...props}
        />
      );
    case "diamond":
      return (
        <polygon
          points={`${cx},${cy - r * 1.3} ${cx + r * 1.3},${cy} ${cx},${cy + r * 1.3} ${cx - r * 1.3},${cy}`}
          {...props}
        />
      );
  }
}

const FOCUS_OPTIONS = ACTIVATIONS.map((a) => ({ value: a.id, label: a.label }));

const fmtX = (x: number) => formatNumber(x, 2);
const fmtAlpha = (alpha: number) => formatNumber(alpha, 2);

const activation = (id: ActivationId) => ACTIVATIONS.find((a) => a.id === id)!;

function describe(x: number, alpha: number, focus: ActivationId): string {
  const active = activation(focus);
  const others = ACTIVATIONS.filter((a) => a.id !== focus)
    .map((a) => `${a.label} ${formatNumber(a.f(x, alpha))}`)
    .join(", ");
  const kink =
    x === 0 && (focus === "relu" || focus === "leaky-relu")
      ? " At the kink x = 0 there is no true derivative; the left-hand slope is shown, as most frameworks use."
      : "";
  return (
    `At x = ${fmtX(x)}, ${active.label} is ${formatNumber(active.f(x, alpha))} ` +
    `and its slope f′(x) is ${formatNumber(active.df(x, alpha))}; ` +
    `the solid straight line through the marker is that tangent.${kink} ` +
    `The other curves give ${others}. Leaky ReLU uses alpha = ${fmtAlpha(alpha)}.`
  );
}

function Grid() {
  return (
    <>
      {X_TICKS.map((t) => (
        <g key={`x${t}`}>
          <line
            x1={sx(t)}
            x2={sx(t)}
            y1={PAD.top}
            y2={HEIGHT - PAD.bottom}
            stroke="var(--border)"
            strokeWidth={t === 0 ? 1.25 : 0.75}
          />
          <text x={sx(t)} y={HEIGHT - 8} textAnchor="middle" fontSize="11" fill="var(--fg-subtle)">
            {formatNumber(t, 0)}
          </text>
        </g>
      ))}
      {Y_TICKS.map((t) => (
        <g key={`y${t}`}>
          <line
            x1={PAD.left}
            x2={WIDTH - PAD.right}
            y1={sy(t)}
            y2={sy(t)}
            stroke="var(--border)"
            strokeWidth={t === 0 ? 1.25 : 0.75}
          />
          <text
            x={PAD.left - 6}
            y={sy(t) + 4}
            textAnchor="end"
            fontSize="11"
            fill="var(--fg-subtle)"
          >
            {formatNumber(t, 0)}
          </text>
        </g>
      ))}
    </>
  );
}

/** Four activations on one axis, a movable input x, and each curve's value and slope there. */
export default function ActivationExplorer() {
  const [x, setX] = useState(1);
  const [alpha, setAlpha] = useState(0.1);
  const [focus, setFocus] = useState<ActivationId>("sigmoid");
  const clipId = useSvgId();
  const titleId = useSvgId();
  const summaryId = useSvgId();
  const active = activation(focus);
  const fx = active.f(x, alpha);
  const slope = active.df(x, alpha);
  const tangent = (t: number) => fx + slope * (t - x);
  const summary = describe(x, alpha, focus);
  const { message, announce } = useAnnouncer(summary);

  const changeFocus = (next: ActivationId) => {
    setFocus(next);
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
        <title id={titleId}>Activation functions plotted from x = −5 to 5</title>
        <defs>
          <clipPath id={clipId}>
            <rect
              x={PAD.left}
              y={PAD.top}
              width={WIDTH - PAD.left - PAD.right}
              height={HEIGHT - PAD.top - PAD.bottom}
            />
          </clipPath>
        </defs>
        <Grid />
        <g clipPath={`url(#${clipId})`} fill="none" strokeLinecap="round">
          <line
            x1={sx(x)}
            x2={sx(x)}
            y1={PAD.top}
            y2={HEIGHT - PAD.bottom}
            stroke="var(--fg-subtle)"
            strokeDasharray="3 3"
          />
          <line
            x1={round(sx(x - TANGENT_REACH))}
            y1={round(sy(tangent(x - TANGENT_REACH)))}
            x2={round(sx(x + TANGENT_REACH))}
            y2={round(sy(tangent(x + TANGENT_REACH)))}
            stroke="var(--fg)"
            strokeWidth={1.5}
          />
          {ACTIVATIONS.map((a) => (
            <g key={a.id} data-curve={a.id}>
              <path
                d={functionPath((t) => a.f(t, alpha), X_DOMAIN, SAMPLES, sx, sy)}
                stroke={STYLE[a.id].color}
                strokeDasharray={STYLE[a.id].dash}
                strokeWidth={a.id === focus ? 3 : 1.75}
                opacity={a.id === focus ? 1 : DIMMED_OPACITY}
              />
              <Marker
                shape={STYLE[a.id].marker}
                cx={sx(x)}
                cy={round(sy(a.f(x, alpha)))}
                r={a.id === focus ? 5 : 3.5}
                color={STYLE[a.id].color}
              />
            </g>
          ))}
        </g>
      </svg>

      <ul aria-label="Legend" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
        {ACTIVATIONS.map((a) => (
          <li key={a.id} className="inline-flex items-center gap-1.5">
            <svg width="26" height="12" aria-hidden="true" focusable="false">
              <line
                x1="1"
                x2="25"
                y1="6"
                y2="6"
                stroke={STYLE[a.id].color}
                strokeWidth="2.5"
                strokeDasharray={STYLE[a.id].dash}
              />
              <Marker shape={STYLE[a.id].marker} cx={13} cy={6} r={3.5} color={STYLE[a.id].color} />
            </svg>
            {a.label}
          </li>
        ))}
      </ul>

      <div className="grid gap-4 sm:grid-cols-2">
        <Slider
          label="Input x"
          value={x}
          min={-5}
          max={5}
          step={0.1}
          onChange={setX}
          format={fmtX}
        />
        <Slider
          label="Leaky slope alpha"
          value={alpha}
          min={0}
          max={ALPHA_MAX}
          step={0.01}
          onChange={setAlpha}
          format={fmtAlpha}
        />
      </div>

      <SegmentedControl
        legend="Tangent line for"
        value={focus}
        options={FOCUS_OPTIONS}
        onChange={changeFocus}
      />

      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">Value and slope of each activation at x = {fmtX(x)}</caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-fg-subtle">
            <th scope="col" className="py-1.5 pr-3 font-medium">
              Function
            </th>
            <th scope="col" className="py-1.5 pr-3 text-right font-medium">
              f(x)
            </th>
            <th scope="col" className="py-1.5 text-right font-medium">
              f′(x)
            </th>
          </tr>
        </thead>
        <tbody>
          {ACTIVATIONS.map((a) => (
            <tr
              key={a.id}
              className={cn(
                "border-b border-border last:border-b-0",
                a.id === focus ? "font-semibold text-fg" : "text-fg-muted",
              )}
            >
              <th scope="row" className="py-1.5 pr-3 text-left font-[inherit]">
                {a.label}
              </th>
              <td className="py-1.5 pr-3 text-right font-mono">{formatNumber(a.f(x, alpha))}</td>
              <td className="py-1.5 text-right font-mono">{formatNumber(a.df(x, alpha))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Summary id={summaryId}>{summary}</Summary>
      <LiveStatus message={message} />
    </div>
  );
}
