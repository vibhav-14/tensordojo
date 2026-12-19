"use client";
import { useMemo, useState } from "react";
import { useAnnouncer } from "./use-announcer";
import { Button } from "@/components/ui/button";
import { SegmentedControl, LiveStatus, Slider, Summary, useSvgId } from "./controls";
import { logistic, neighbours, region, type Point } from "./decision-boundary-math";

const initial: Point[] = [
  { x: -0.7, y: 0.55, label: 0 },
  { x: -0.55, y: -0.2, label: 0 },
  { x: -0.25, y: 0.25, label: 0 },
  { x: 0.35, y: 0.65, label: 0 },
  { x: 0.65, y: 0.35, label: 1 },
  { x: 0.4, y: -0.3, label: 1 },
  { x: 0.75, y: -0.6, label: 1 },
  { x: -0.4, y: -0.6, label: 1 },
];
const limit = 48;
const tick = (v: number) => v.toFixed(2);
const scale = (v: number) => 200 + 200 * v;
const snap = (v: number) => Math.min(1, Math.max(-1, Math.round(v * 20) / 20));

export default function DecisionBoundary() {
  const id = useSvgId();
  const [points, setPoints] = useState(initial);
  const [method, setMethod] = useState<"logistic" | "knn">("logistic");
  const [label, setLabel] = useState<"0" | "1">("1");
  const [k, setK] = useState(3);
  const [lambda, setLambda] = useState(0.05);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const predict = useMemo(
    () => (method === "logistic" ? logistic(points, lambda) : neighbours(points, k)),
    [method, points, lambda, k],
  );
  const mask = useMemo(() => region(predict, 80), [predict]);
  const score = predict(x, y);
  const ones = points.filter((p) => p.label === 1).length;
  function add(px: number, py: number) {
    if (points.length >= limit) return;
    announce();
    setX(px);
    setY(py);
    setPoints([...points, { x: px, y: py, label: label === "1" ? 1 : 0 }]);
  }
  const description =
    points.length +
    " points (" +
    (points.length - ones) +
    " circles, " +
    ones +
    " squares). At (" +
    tick(x) +
    ", " +
    tick(y) +
    ") the model predicts class " +
    (score > 0.5 ? 1 : 0) +
    ". " +
    (method === "logistic" ? "Class 1 probability" : "Class 1 vote share") +
    " is " +
    (100 * score).toFixed(1) +
    "%.";
  const { message, announce } = useAnnouncer(description);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <SegmentedControl
        legend="Classifier"
        value={method}
        onChange={(value) => {
          setMethod(value);
          announce();
        }}
        options={[
          { value: "logistic", label: "Logistic regression" },
          { value: "knn", label: "k-NN" },
        ]}
      />
      {method === "logistic" ? (
        <Slider
          label="Regularisation (λ)"
          value={lambda}
          min={0.01}
          max={1}
          step={0.01}
          format={tick}
          onChange={(value) => {
            setLambda(value);
            announce();
          }}
        />
      ) : (
        <Slider
          label="Neighbours (k)"
          value={k}
          min={1}
          max={points.length}
          step={1}
          format={String}
          onChange={(value) => {
            setK(value);
            announce();
          }}
        />
      )}
      <SegmentedControl
        legend="Add points to"
        value={label}
        onChange={setLabel}
        options={[
          { value: "0", label: "● Class 0" },
          { value: "1", label: "■ Class 1" },
        ]}
      />
      <p className="text-sm text-fg-muted">
        Click the map to add a point, or move the crosshair with the sliders and choose Add point.
        Plain blue marks class 0 and diagonal stripes mark class 1. Both axes run from −1 to 1.
      </p>
      <button
        type="button"
        aria-disabled={points.length >= limit}
        aria-label="Add a point on the decision map"
        aria-describedby={id}
        className="relative mx-auto w-full max-w-96 cursor-crosshair rounded-lg bg-surface-2 aria-disabled:cursor-default"
        onClick={(e) => {
          if (e.detail === 0) {
            add(x, y);
            return;
          }
          const box = e.currentTarget.getBoundingClientRect();
          add(
            snap((2 * (e.clientX - box.left)) / box.width - 1),
            snap(1 - (2 * (e.clientY - box.top)) / box.height),
          );
        }}
      >
        <svg
          viewBox="0 0 400 400"
          className="block w-full overflow-visible text-fg"
          aria-hidden="true"
        >
          <rect width="400" height="400" className="fill-accent" opacity=".24" />
          <defs>
            <pattern id={id + "stripe"} width="3" height="3" patternUnits="userSpaceOnUse">
              <rect width="3" height="3" className="fill-surface-2" />
              <rect width="3" height="3" className="fill-danger" opacity=".27" />
              <path d="M0 3L3 0" stroke="currentColor" opacity=".28" strokeWidth=".3" />
            </pattern>
          </defs>
          <path
            d={mask}
            transform="scale(5)"
            fill={"url(#" + id + "stripe)"}
            shapeRendering="crispEdges"
          />
          <path
            d="M0 200H400 M200 0V400"
            stroke="currentColor"
            strokeDasharray="4 4"
            opacity=".55"
          />
          <g stroke="currentColor" strokeWidth="1.8">
            {points.map((p, i) =>
              p.label === 0 ? (
                <circle key={i} cx={scale(p.x)} cy={scale(-p.y)} r="7" className="fill-accent" />
              ) : (
                <rect
                  key={i}
                  x={scale(p.x) - 7}
                  y={scale(-p.y) - 7}
                  width="14"
                  height="14"
                  className="fill-danger"
                />
              ),
            )}
          </g>
          <path
            transform={"translate(" + scale(x) + " " + scale(-y) + ")"}
            d="M-14 0H14 M0 -14V14"
            stroke="currentColor"
            strokeWidth="2.5"
          />
        </svg>
      </button>
      <Summary id={id}>{description}</Summary>
      <LiveStatus message={message} />
      <div className="grid grid-cols-2 gap-4">
        <Slider
          label="x"
          value={x}
          min={-1}
          max={1}
          step={0.05}
          format={tick}
          onChange={(value) => {
            setX(value);
            announce();
          }}
        />
        <Slider
          label="y"
          value={y}
          min={-1}
          max={1}
          step={0.05}
          format={tick}
          onChange={(value) => {
            setY(value);
            announce();
          }}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={points.length >= limit} onClick={() => add(x, y)}>
          Add point
        </Button>
        <Button
          variant="secondary"
          disabled={points.length === initial.length}
          onClick={() => {
            announce();
            setPoints(points.slice(0, -1));
            setK(Math.min(k, points.length - 1));
          }}
        >
          Undo
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            announce();
            setPoints(initial);
            setK(3);
            setX(0);
            setY(0);
            setLambda(0.05);
            setLabel("1");
            setMethod("logistic");
          }}
        >
          Reset
        </Button>
      </div>
      {points.length >= limit && (
        <p role="status">Point limit reached. Undo a point or reset to add more.</p>
      )}
      <p className="text-sm text-fg-muted">
        {method === "logistic"
          ? "The fit penalises both slopes and leaves the intercept free. Increase λ to pull the slopes towards zero."
          : "Equal distances favour earlier points. A tied vote selects class 0. Try k = 1 to see the region around each example."}{" "}
        Shading samples an 80 × 80 grid. The readout uses the exact crosshair coordinates.
      </p>
    </div>
  );
}
