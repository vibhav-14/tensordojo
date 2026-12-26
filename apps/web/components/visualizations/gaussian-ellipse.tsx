"use client";
import { useState } from "react";
import { useAnnouncer } from "./use-announcer";
import { Button } from "@/components/ui/button";
import { GaussianMixture } from "./gaussian-mixture";
import { SegmentedControl, LiveStatus, Slider, Summary, useSvgId } from "./controls";
import { gaussian, normalPairs, type Gaussian } from "./gaussian-ellipse-math";

const initial: Gaussian = { mx: 0, my: 0, sx: 1.2, sy: 0.8, rho: 0.65 };
const format = (v: number) => v.toFixed(2);
const position = (v: number) => 220 + 40 * v;
const controls = [
  ["mx", "Mean x", -1.5, 1.5],
  ["my", "Mean y", -1.5, 1.5],
  ["sx", "Standard deviation x", 0.25, 1.75],
  ["sy", "Standard deviation y", 0.25, 1.75],
  ["rho", "Correlation (ρ)", -0.95, 0.95],
] as const;

export default function GaussianEllipse() {
  const [mode, setMode] = useState<"single" | "mixture">("single");
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <SegmentedControl
        legend="Model"
        value={mode}
        options={[
          { value: "single", label: "Single Gaussian" },
          { value: "mixture", label: "Mixture fitting" },
        ]}
        onChange={setMode}
      />
      {mode === "single" ? <SingleGaussian /> : <GaussianMixture />}
    </div>
  );
}
function SingleGaussian() {
  const id = useSvgId();
  const [params, setParams] = useState(initial);
  const [seed, setSeed] = useState(1);
  const { mx, my, rho } = params;
  const { xx, yy, xy, determinant, transform } = gaussian(params);
  const samples = normalPairs(seed, 160).map(([u, v]) => transform(u, v));
  const description =
    "Mean (" +
    format(mx) +
    ", " +
    format(my) +
    "). Covariance " +
    xy.toFixed(4) +
    ". The contours " +
    (rho === 0 ? "align with the axes" : rho > 0 ? "tilt upwards" : "tilt downwards") +
    ". Sample batch " +
    seed +
    ".";
  const { message, announce } = useAnnouncer(description);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="text-sm text-fg-muted">
        Move the mean to shift the centre. Reverse the correlation to change the tilt while keeping
        both marginal spreads fixed.
      </p>
      <svg
        role="img"
        aria-label="Gaussian samples and density contours"
        aria-describedby={id}
        viewBox="0 0 440 440"
        className="mx-auto w-full max-w-96 rounded-lg bg-surface-2 text-fg"
      >
        {[-4, -2, 0, 2, 4].map((t) => (
          <g key={t} fill="currentColor" fontSize="16">
            <path
              d={"M" + position(t) + " 20V420 M20 " + position(-t) + "H420"}
              stroke="currentColor"
              opacity={t === 0 ? 0.45 : 0.14}
            />
            <text textAnchor="middle" x={position(t)} y="433">
              {t}
            </text>
            <text x="3" y={position(-t) + 5}>
              {t}
            </text>
          </g>
        ))}
        <defs>
          <clipPath id={id + "clip"}>
            <rect x="20" y="20" width="400" height="400" />
          </clipPath>
        </defs>
        <g clipPath={"url(#" + id + "clip)"}>
          {[2, 1].map((r) => (
            <polygon
              key={r}
              points={Array.from({ length: 160 }, (_, i) => {
                const angle = (i * Math.PI) / 80;
                const [x, y] = transform(r * Math.cos(angle), r * Math.sin(angle));
                return position(x) + "," + position(-y);
              }).join(" ")}
              className="stroke-accent fill-accent"
              strokeWidth="2.5"
              fillOpacity=".11"
            />
          ))}
          {samples.map(([x, y], i) => (
            <circle
              key={i}
              cx={position(x)}
              cy={position(-y)}
              r="2.7"
              fill="currentColor"
              opacity=".62"
            />
          ))}
          <path
            transform={"translate(" + position(mx) + " " + position(-my) + ")"}
            d="M-11 0H11 M0 -11V11"
            className="stroke-danger"
            strokeWidth="4"
          />
        </g>
      </svg>
      <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
        <span>Covariance Σ</span>
        <table
          aria-label="Covariance matrix in x and y order"
          className="border-x-2 border-fg text-center font-mono tabular-nums"
        >
          <tbody>
            {[
              [xx, xy],
              [xy, yy],
            ].map((row, i) => (
              <tr key={i}>
                {row.map((v, j) => (
                  <td className="px-2 py-0.5" key={j}>
                    {v.toFixed(4)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <span>det Σ = {determinant.toFixed(5)}</span>
      </div>
      <Summary id={id}>{description}</Summary>
      <LiveStatus message={message} />
      <div className="grid gap-3 sm:grid-cols-2">
        {controls.map(([key, label, min, max]) => (
          <Slider
            key={key}
            label={label}
            min={min}
            max={max}
            step={0.05}
            value={params[key]}
            format={format}
            onChange={(value) => {
              setParams({ ...params, [key]: value });
              announce();
            }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            setSeed(seed + 1);
            announce();
          }}
        >
          Resample
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            announce();
            setParams(initial);
            setSeed(1);
          }}
        >
          Reset
        </Button>
      </div>
      <p className="text-sm text-fg-muted">
        The cross marks the mean. The inner and outer ellipses enclose about 39% and 86% of the
        distribution. Each batch draws 160 points, some of which can fall outside the plot. Positive
        scales and a correlation strictly between −1 and 1 keep the matrix positive-definite.
      </p>
    </div>
  );
}
