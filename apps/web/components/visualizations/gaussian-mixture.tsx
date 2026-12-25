"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LiveStatus, SegmentedControl, Summary, useSvgId } from "./controls";
import { useAnnouncer } from "./use-announcer";
import { contribution, fitMixture, type examples } from "./gaussian-mixture-math";

const xPos = (x: number) => 28 + (x - 36) * 26;
const yPos = (d: number) => 178 - 350 * d;

export function GaussianMixture() {
  const id = useSvgId();
  const [example, setExample] = useState<keyof typeof examples>("labels");
  const [steps, setSteps] = useState(0);
  const { components, logLikelihood, widths, responsibilities } = fitMixture(example, steps);
  const summary =
    "Step " +
    steps +
    " of 6. Log likelihood " +
    logLikelihood.toFixed(4) +
    ". " +
    components
      .map(
        (c, i) =>
          "Printer " +
          (i + 1) +
          ": weight " +
          c.weight.toFixed(4) +
          ", mean " +
          c.mean.toFixed(2) +
          " mm, variance " +
          c.variance.toFixed(3) +
          " mm².",
      )
      .join(" ");
  const { message, announce } = useAnnouncer(summary);
  const path = (density: (x: number) => number) =>
    Array.from({ length: 241 }, (_, i) => {
      const x = 36 + i / 20;
      return (i === 0 ? "M" : "L") + xPos(x) + " " + yPos(density(x));
    }).join(" ");
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <SegmentedControl
        legend="Label widths"
        value={example}
        onChange={(value) => {
          setExample(value);
          setSteps(0);
          announce();
        }}
        options={[
          { label: "Lesson example", value: "labels" },
          { label: "Two groups", value: "groups" },
        ]}
      />
      <p className="text-sm text-fg-muted">
        Each dot marks a measured width. Step through EM to update both printers. The solid curve
        adds their weighted densities. Long dashes show printer 1 and short dashes show printer 2.
      </p>
      <svg
        role="img"
        aria-label="Fitted mixture of label widths"
        aria-describedby={id}
        viewBox="0 0 364 232"
        className="w-full max-w-lg mx-auto rounded-lg bg-surface-2 text-fg"
      >
        {[0, 0.2, 0.4].map((d) => (
          <g key={d}>
            <path d={"M28 " + yPos(d) + "h312"} stroke="currentColor" opacity=".25" />
            <text x="24" y={yPos(d) + 4} fontSize="13" textAnchor="end" fill="currentColor">
              {d}
            </text>
          </g>
        ))}
        {[36, 38, 40, 42, 44, 46, 48].map((x) => (
          <text key={x} x={xPos(x)} y="201" textAnchor="middle" fill="currentColor" fontSize="14">
            {x}
          </text>
        ))}
        <text x="182" y="222" textAnchor="middle" fill="currentColor" fontSize="13">
          Width (mm)
        </text>
        <text x="182" y="20" textAnchor="middle" fill="currentColor" fontSize="13">
          Density per mm
        </text>
        {components.map((c, i) => (
          <path
            key={i}
            d={path((x) => contribution(x, c))}
            stroke="currentColor"
            fill="none"
            strokeWidth="2"
            strokeDasharray={i === 0 ? "9 4" : "2 3"}
          />
        ))}
        <path
          d={path((x) => components.reduce((n, c) => n + contribution(x, c), 0))}
          fill="none"
          className="stroke-accent"
          strokeWidth="3"
        />
        {widths.map((x) => (
          <circle key={x} cx={xPos(x)} cy={178} r="4" fill="currentColor" />
        ))}
      </svg>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            if (steps >= 6) return;
            setSteps(steps + 1);
            announce();
          }}
          aria-disabled={steps === 6}
        >
          EM step
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setSteps(0);
            announce();
          }}
        >
          Reset
        </Button>
      </div>
      <Summary id={id}>{summary}</Summary>
      <LiveStatus message={message} />
      <table className="w-full text-center text-sm tabular-nums">
        <caption className="pb-2">Responsibilities under the current fit</caption>
        <thead>
          <tr>
            <th scope="col">Width (mm)</th>
            <th scope="col">Printer 1</th>
            <th scope="col">Printer 2</th>
          </tr>
        </thead>
        <tbody>
          {widths.map((x, i) => (
            <tr key={x}>
              <th scope="row">{x}</th>
              {responsibilities[i]!.map((r, k) => (
                <td key={k}>{r.toFixed(4)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-fg-muted">
        {example === "labels"
          ? "The outer labels pull equally in opposite directions. Both means stay at 42 mm while the spreads and weights change."
          : "Compare the middle label with the outer ones. Which label has the most uncertain printer assignment?"}
      </p>
    </div>
  );
}
