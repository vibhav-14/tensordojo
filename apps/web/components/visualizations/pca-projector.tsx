"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAnnouncer } from "./use-announcer";
import { LiveStatus, Slider, Summary, useSvgId } from "./controls";
import { cloud, embedding, project } from "./pca-projector-math";

const X = (v: number) => 210 + 126 * v;
const Y = (v: number) => 199 - 126 * v;
const angle = (a: number) => Math.round(a) + "°";

export default function PcaProjector() {
  const id = useSvgId();
  const [degrees, setDegrees] = useState(75);
  const [index, setIndex] = useState(2);
  const { projections, total, variance, pcDegrees, maximum } = project(cloud, degrees);
  const percent = (v: number) => ((100 * v) / total).toFixed(1) + "%";
  const description =
    "At " +
    angle(degrees) +
    ", projected variance is " +
    variance.toFixed(3) +
    " (" +
    percent(variance) +
    " of total). PC1 at " +
    angle(pcDegrees) +
    " captures " +
    percent(maximum) +
    ". Point " +
    (index + 1) +
    " has score " +
    projections[index]!.score.toFixed(3) +
    " and neighbour distance " +
    embedding[index]!.toFixed(3) +
    " from point 1.";
  const { message, announce } = useAnnouncer(description);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Slider
        label="Projection angle"
        min={0}
        max={180}
        step={1}
        value={degrees}
        onChange={(n) => {
          setDegrees(n);
          announce();
        }}
        format={angle}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            setDegrees(Math.round(pcDegrees));
            announce();
          }}
        >
          Align with PC1
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setDegrees(Math.round((pcDegrees + 90) % 180));
            announce();
          }}
        >
          Perpendicular
        </Button>
      </div>
      <svg
        role="img"
        aria-label="Point cloud, projections and neighbour distances"
        aria-describedby={id}
        className="mx-auto w-full max-w-md rounded-lg bg-surface-2 text-fg"
        viewBox="0 0 420 528"
      >
        <g stroke="currentColor" opacity=".15">
          <path d="M210 12V387 M20 199H400" />
          <circle cx="210" cy="199" r="126" fill="none" />
        </g>
        <path
          d="M24 199H396"
          transform={"rotate(" + -pcDegrees + " 210 199)"}
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="7 5"
        />
        <path
          d="M28 199H392"
          transform={"rotate(" + -degrees + " 210 199)"}
          className="stroke-accent"
          strokeWidth="3"
        />
        {projections.map(({ x, y, px, py }, i) => (
          <g key={i}>
            <line
              x1={X(x)}
              x2={X(px)}
              y1={Y(y)}
              y2={Y(py)}
              stroke="currentColor"
              opacity={i === index ? 1 : 0.23}
              strokeWidth={i === index ? 2 : 1}
            />
            <circle cx={X(x)} cy={Y(y)} r="4.5" fill="currentColor" />
            <circle cx={X(px)} cy={Y(py)} r="3.5" className="fill-accent" />
          </g>
        ))}
        <g fill="currentColor" fontSize="16">
          <text x="20" y="401">
            Linear projection
          </text>
          <text x="20" y="469">
            Distance along neighbour chain
          </text>
        </g>
        <path d="M22 426H398 M22 495H398" stroke="currentColor" opacity=".4" />
        {projections.map(({ score }, i) => (
          <g key={i} className="fill-accent">
            <circle cx={X(score)} cy="426" r="4" />
            <circle cx={26 + (368 * embedding[i]!) / embedding.at(-1)!} cy="495" r="4" />
          </g>
        ))}
        <g fill="none" stroke="currentColor" strokeWidth="2.5">
          <circle cx={X(projections[index]!.x)} cy={Y(projections[index]!.y)} r="9" />
          <circle cx={X(projections[index]!.px)} cy={Y(projections[index]!.py)} r="8" />
          <circle cx={X(projections[index]!.score)} cy="426" r="9" />
          <circle cx={26 + (368 * embedding[index]!) / embedding.at(-1)!} cy="495" r="9" />
        </g>
      </svg>
      <Slider
        label="Highlight point"
        min={1}
        max={cloud.length}
        step={1}
        value={index + 1}
        onChange={(n) => {
          setIndex(n - 1);
          announce();
        }}
        format={String}
      />
      <Summary id={id}>{description}</Summary>
      <LiveStatus message={message} />
      <p className="text-sm text-fg-muted">
        The solid axis turns through the mean. The dashed line marks the first principal component
        (PC1). Variance averages the squared scores of all 25 centred points.
      </p>
      <p className="text-sm text-fg-muted">
        Align with PC1 and compare points 1 and 7. Their linear scores coincide. The lower strip
        adds the distances between consecutive neighbours from point 1, keeping them apart. Each
        strip has its own scale.
      </p>
    </div>
  );
}
