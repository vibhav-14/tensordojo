"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LiveStatus, Slider, Summary, useSvgId } from "./controls";
import { useAnnouncer } from "./use-announcer";
import { experiment, grid, noiseVariance, target } from "./bias-variance-polyfit-math";

const xPosition = (x: number) => 260 + 218 * x;
const yPosition = (y: number) => 142 - 58 * y;
const coordinates = (curve: number[]) =>
  curve.map((v, i) => xPosition(grid[i]!) + "," + yPosition(v)).join(" ");

export default function BiasVariancePolyfit() {
  const [degree, setDegree] = useState(2);
  const [seed, setSeed] = useState(31);
  const id = useSvgId();
  const { fits, average, biasSquared, variance, total } = experiment(degree, seed);
  const terms = [
    ["Bias²", biasSquared],
    ["Variance", variance],
    ["Noise", noiseVariance],
  ] as const;
  const description = `Degree ${degree}, sample batch ${seed - 30}. Estimated mean squared prediction error ${total.toFixed(4)}. Bias squared ${biasSquared.toFixed(4)}, variance ${variance.toFixed(4)}, noise ${noiseVariance.toFixed(4)}.`;
  const { message, announce } = useAnnouncer(description);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Slider
        label="Polynomial degree"
        min={0}
        max={9}
        step={1}
        value={degree}
        onChange={(value) => {
          setDegree(value);
          announce();
        }}
        format={String}
      />
      <p className="text-sm text-fg-muted">
        The dashed curve is the true mean. Each thin curve fits 13 noisy observations. The bold
        curve averages all 24 fits.
      </p>
      <svg
        className="w-full rounded-lg bg-surface-2 text-fg"
        viewBox="0 0 500 286"
        role="img"
        aria-label="Polynomial fits across training sets"
        aria-describedby={id}
      >
        <defs>
          <clipPath id={id + "plot"}>
            <rect x="42" y="26" width="436" height="232" />
          </clipPath>
        </defs>
        {[-2, -1, 0, 1, 2].map((t) => (
          <g key={t} fill="currentColor" fontSize="15">
            <path
              d={`M42 ${yPosition(t)}H478 M${xPosition(t / 2)} 26V258`}
              stroke="currentColor"
              opacity={t === 0 ? 0.38 : 0.15}
            />
            <text x="32" y={yPosition(t) + 5} textAnchor="end">
              {t}
            </text>
            <text x={xPosition(t / 2)} y="279" textAnchor="middle">
              {t / 2}
            </text>
          </g>
        ))}
        <g clipPath={`url(#${id}plot)`} fill="none">
          {fits.map((fit, i) => (
            <polyline
              key={i}
              className="stroke-accent"
              opacity=".28"
              strokeWidth="1.6"
              points={coordinates(fit)}
            />
          ))}
          <polyline className="stroke-accent" points={coordinates(average)} strokeWidth="4" />
          <polyline
            stroke="currentColor"
            points={coordinates(target)}
            strokeWidth="2.5"
            strokeDasharray="7 5"
          />
        </g>
      </svg>
      <div className="flex flex-col gap-2">
        {terms.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[5rem_1fr_4rem] items-center gap-2 text-sm">
            <span>{label}</span>
            <div className="h-3 overflow-hidden rounded-sm bg-surface-2">
              <div className="h-full bg-accent" style={{ width: (100 * value) / total + "%" }} />
            </div>
            <span className="text-right font-mono tabular-nums">{value.toFixed(4)}</span>
          </div>
        ))}
      </div>
      <Summary id={id}>{description}</Summary>
      <LiveStatus message={message} />
      <p className="text-sm text-fg-muted">
        Bars show shares of the total across 81 evenly spaced inputs. Bias² measures the mean fit’s
        squared gap from truth. Variance measures spread around that fit. Resampling redraws the
        noise at the same training inputs. At degree 2 or higher, the true bias is zero. With only
        24 fits, the estimated squared bias still averages about one twenty-fourth of the prediction
        variance.
      </p>
      <Button
        className="self-start"
        onClick={() => {
          setSeed((s) => s + 1);
          announce();
        }}
      >
        Resample training sets
      </Button>
    </div>
  );
}
