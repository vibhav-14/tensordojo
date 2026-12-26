"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LiveStatus, Slider, Summary, useSvgId } from "./controls";
import { useAnnouncer } from "./use-announcer";
import { fitLine, type Point } from "./least-squares-fit-math";

const initial = [2, 4, 3, 6, 5, 8].map((y, i) => ({ x: 2 * i, y }));
const px = (x: number) => 32 + 44 * x;
const py = (y: number) => 274 - 24 * y;
const format = (v: number) => v.toFixed(1);
const snap = (v: number) => Math.max(0, Math.min(10, Math.round(v * 10) / 10));

export default function LeastSquaresFit() {
  const [points, setPoints] = useState(initial);
  const [index, setIndex] = useState(2);
  const drag = useRef<number | null>(null);
  const id = useSvgId();
  const line = fitLine(points);
  const current = points[index]!;
  function change(i: number, point: Point) {
    setPoints((previous) => previous.map((p, j) => (i === j ? point : p)));
  }
  const summary =
    "Fitted y = " +
    line.slope.toFixed(2) +
    "x " +
    (line.intercept < 0 ? "− " : "+ ") +
    Math.abs(line.intercept).toFixed(2) +
    ". Sum of squared residuals = " +
    line.squaredError.toFixed(2) +
    "." +
    (line.unique ? "" : " All x values coincide, so this horizontal fit is one of many solutions.");
  const { message, announce } = useAnnouncer(summary);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="text-sm text-fg-muted">
        Drag a point or select its number and adjust the coordinates. Each dashed segment shows a
        vertical residual.
      </p>
      <svg
        viewBox="0 0 496 304"
        role="img"
        aria-label="Least-squares line and observed points"
        aria-describedby={id}
        className="w-full rounded-lg bg-surface-2 text-fg"
        onPointerMove={(event) => {
          if (drag.current === null) return;
          const matrix = event.currentTarget.getScreenCTM();
          if (!matrix) return;
          const pos = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
          change(drag.current, { x: snap((pos.x - 32) / 44), y: snap((274 - pos.y) / 24) });
        }}
        onLostPointerCapture={() => {
          drag.current = null;
          announce();
        }}
      >
        <defs>
          <clipPath id={id + "plot"}>
            <rect x="32" y="34" width="440" height="240" />
          </clipPath>
        </defs>
        {[0, 2, 4, 6, 8, 10].map((t) => (
          <g key={t} fill="currentColor" fontSize="15">
            <path d={`M32 ${py(t)}H472 M${px(t)} 34V274`} stroke="currentColor" opacity=".15" />
            <text x={px(t)} y="295" textAnchor="middle">
              {t}
            </text>
            <text x="24" y={py(t) + 5} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        <text x="32" y="20" fill="currentColor">
          y
        </text>
        <text x="480" y="279" fill="currentColor">
          x
        </text>
        <g clipPath={`url(#${id}plot)`}>
          <line
            x1={px(0)}
            x2={px(10)}
            y1={py(line.predict(0))}
            y2={py(line.predict(10))}
            className="stroke-data"
            strokeWidth="3"
          />
          {points.map((p, i) => (
            <line
              key={i}
              x1={px(p.x)}
              x2={px(p.x)}
              y1={py(p.y)}
              y2={py(line.predict(p.x))}
              stroke="currentColor"
              strokeDasharray="4 3"
              strokeWidth="2"
            />
          ))}
        </g>
        {points.map((p, i) => (
          <g
            key={i}
            transform={`translate(${px(p.x)} ${py(p.y)})`}
            className="cursor-grab touch-none"
            onPointerDown={(event) => {
              event.currentTarget.ownerSVGElement!.setPointerCapture(event.pointerId);
              drag.current = i;
              setIndex(i);
            }}
          >
            <circle r="19" fill="transparent" />
            <circle r="11" className={i === index ? "fill-data" : "fill-fg"} />
            <text
              textAnchor="middle"
              y="5"
              fontSize="14"
              className={i === index ? "fill-accent-fg" : "fill-surface"}
            >
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <Summary id={id}>{summary}</Summary>
      <LiveStatus message={message} />
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm">
          Point{" "}
          <select
            className="rounded border border-border-strong bg-surface p-2"
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
          >
            {points.map((_, i) => (
              <option key={i} value={i}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="ghost"
          onClick={() => {
            setPoints(initial);
            setIndex(2);
            announce();
          }}
        >
          Reset points
        </Button>
      </div>
      {(["x", "y"] as const).map((axis) => (
        <Slider
          key={axis}
          label={axis + " coordinate"}
          min={0}
          max={10}
          step={0.1}
          value={current[axis]}
          format={format}
          onChange={(v) => {
            change(index, { ...current, [axis]: v });
            announce();
          }}
        />
      ))}
    </div>
  );
}
