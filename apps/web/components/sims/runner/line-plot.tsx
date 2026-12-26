"use client";

import { useEffect, useRef } from "react";
import { formatNumber, linearScale } from "@/components/visualizations/plot";
import { subscribeTheme } from "@/lib/theme";
import type { SimClient } from "../engine/client";
import type { Sample } from "../engine/loop";
import type { BaseInputs } from "../engine/model";
import { toneVariable, type Tone } from "../stage/palette";
import { extent, niceAxis, rollingWindow } from "./plot-math";

export interface PlotSeries<K extends string> {
  channel: K;
  label: string;
  tone: Tone;
  /** Targets are dashed and separate readings are dots, so colour never carries it alone. */
  style: "line" | "dashed" | "dots";
}

export interface PlotSpec<K extends string> {
  title: string;
  unit: string;
  /** Multiplies every channel, for example radians to degrees. */
  scale?: number;
  /** The axis is never shorter than this, in the plotted unit. */
  minSpan: number;
  series: readonly PlotSeries<K>[];
  /** A shaded band of `center` plus or minus twice `sigma`. */
  band?: { center: K; sigma: K; label: string; tone: Tone };
}

const HEIGHT = 170;
const MARGIN = { top: 8, right: 8, bottom: 20, left: 44 } as const;
const DOT_RADIUS = 2;

interface Colors {
  text: string;
  grid: string;
  tone: (tone: Tone) => string;
}

function draw<K extends string>(
  canvas: HTMLCanvasElement,
  { series, band, scale = 1, minSpan }: PlotSpec<K>,
  history: readonly Sample<K>[],
  seconds: number,
  { text, grid, tone }: Colors,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ratio = window.devicePixelRatio;
  const width = canvas.clientWidth;
  // Setting a canvas's size also clears it.
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(HEIGHT * ratio);
  context.scale(ratio, ratio);

  const [t0, t1] = rollingWindow(history.at(-1)?.t ?? 0, seconds);
  const shown = history.filter((sample) => sample.t >= t0);
  const value = (sample: Sample<K>, channel: K) => sample.channels[channel] * scale;
  const edge = (sample: Sample<K>, side: 1 | -1) =>
    band ? value(sample, band.center) + side * 2 * value(sample, band.sigma) : Number.NaN;
  const [low, high] = extent(
    shown.flatMap((sample) => [
      ...series.map(({ channel }) => value(sample, channel)),
      edge(sample, 1),
      edge(sample, -1),
    ]),
  ) ?? [0, 0];
  const ticks = niceAxis(low, high, minSpan);
  const x = linearScale([t0, t1], [MARGIN.left, width - MARGIN.right]);
  const y = linearScale([ticks[0]!, ticks.at(-1)!], [HEIGHT - MARGIN.bottom, MARGIN.top]);

  context.font = `11px ${getComputedStyle(canvas).fontFamily}`;
  context.lineWidth = 1;
  context.strokeStyle = grid;
  context.fillStyle = text;
  context.textAlign = "right";
  context.textBaseline = "middle";
  const digits = Math.max(0, -Math.floor(Math.log10(ticks[1]! - ticks[0]!) + 1e-9));
  for (const tick of ticks) {
    context.beginPath();
    context.moveTo(MARGIN.left, y(tick));
    context.lineTo(width - MARGIN.right, y(tick));
    context.stroke();
    context.fillText(formatNumber(tick, digits), MARGIN.left - 6, y(tick));
  }
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  for (let t = Math.ceil(t0 / 2) * 2; t <= t1; t += 2) {
    context.fillText(`${t} s`, Math.min(x(t), width - MARGIN.right - 8), HEIGHT - 5);
  }

  if (band && shown.length > 1) {
    context.beginPath();
    for (const sample of shown) context.lineTo(x(sample.t), y(edge(sample, 1)));
    for (const sample of shown.toReversed()) context.lineTo(x(sample.t), y(edge(sample, -1)));
    context.closePath();
    context.fillStyle = tone(band.tone);
    context.globalAlpha = 0.2;
    context.fill();
    context.globalAlpha = 1;
  }

  context.lineJoin = "round";
  for (const { channel, tone: name, style } of series) {
    context.strokeStyle = context.fillStyle = tone(name);
    if (style === "dots") {
      for (const sample of shown) {
        const reading = value(sample, channel);
        if (Number.isNaN(reading)) continue;
        context.beginPath();
        context.arc(x(sample.t), y(reading), DOT_RADIUS, 0, 2 * Math.PI);
        context.fill();
      }
      continue;
    }
    context.lineWidth = style === "dashed" ? 1.5 : 2;
    context.setLineDash(style === "dashed" ? [6, 4] : []);
    context.beginPath();
    for (const sample of shown) context.lineTo(x(sample.t), y(value(sample, channel)));
    context.stroke();
    context.setLineDash([]);
  }
}

function LegendMark({ tone, style }: { tone: Tone; style: PlotSeries<string>["style"] | "band" }) {
  const color = `var(${toneVariable(tone)})`;
  return (
    <svg aria-hidden width={18} height={10} className="shrink-0">
      {style === "dots" ? (
        <circle cx={9} cy={5} r={2.5} fill={color} />
      ) : style === "band" ? (
        <rect width={18} height={10} fill={color} fillOpacity={0.3} />
      ) : (
        <path
          d="M0 5 H18"
          stroke={color}
          strokeWidth={2}
          strokeDasharray={style === "dashed" ? "5 3" : undefined}
        />
      )}
    </svg>
  );
}

/** A rolling plot of the last few seconds of some channels, redrawn as samples arrive. */
export function LinePlot<I extends BaseInputs, K extends string>({
  client,
  plot,
  seconds,
}: {
  client: SimClient<I, K>;
  plot: PlotSpec<K>;
  seconds: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { title, unit, series, band } = plot;

  useEffect(() => {
    const canvas = ref.current!;
    let pending = 0;
    let colors: Colors;
    const redraw = () => {
      pending ||= requestAnimationFrame(() => {
        pending = 0;
        draw(canvas, plot, client.history, seconds, colors);
      });
    };
    const readColors = () => {
      const style = getComputedStyle(canvas);
      const token = (name: string) => style.getPropertyValue(name).trim();
      colors = {
        text: token("--fg-muted"),
        grid: token("--border"),
        tone: (tone) => token(toneVariable(tone)),
      };
      redraw();
    };
    readColors();
    const resize = new ResizeObserver(redraw);
    resize.observe(canvas);
    const stops = [client.onFrame(redraw), subscribeTheme(readColors)];
    return () => {
      cancelAnimationFrame(pending);
      resize.disconnect();
      for (const stop of stops) stop();
    };
  }, [client, plot, seconds]);

  const names = [...series.map(({ label }) => label), ...(band ? [band.label] : [])];
  return (
    <figure className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-3">
      <figcaption className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs text-fg-muted">
        <span className="text-sm font-medium text-fg">
          {title} <span className="font-normal text-fg-muted">({unit})</span>
        </span>
        {series.map(({ channel, label, tone, style }) => (
          <span key={channel} className="inline-flex items-center gap-1.5">
            <LegendMark tone={tone} style={style} />
            {label}
          </span>
        ))}
        {band ? (
          <span className="inline-flex items-center gap-1.5">
            <LegendMark tone={band.tone} style="band" />
            {band.label}
          </span>
        ) : null}
      </figcaption>
      <canvas
        ref={ref}
        role="img"
        aria-label={`Plot of ${names.join(", ")} in ${unit} over the last ${seconds} seconds. The readout gives the current values.`}
        className="block w-full"
        style={{ height: HEIGHT }}
      />
    </figure>
  );
}
