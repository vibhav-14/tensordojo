"use client";
import { useState } from "react";
import { useAnnouncer } from "./use-announcer";
import { LiveStatus, Slider, Summary, useSvgId } from "./controls";
import { curve, evaluate, negatives, positives, scores } from "./threshold-and-roc-math";

const percent = (v: number) => (100 * v).toFixed(1) + "%";
const scoreText = (v: number) => (v / 100).toFixed(2);
const scoreX = (v: number) => 24 + 3.72 * v;
const cx = (v: number) => 48 + 318 * v;
const cy = (v: number) => 218 - 193 * v;

export default function ThresholdAndRoc() {
  const [threshold, setThreshold] = useState(50);
  const [weight, setWeight] = useState(1);
  const id = useSvgId();
  const m = evaluate(threshold, weight);
  const roc = curve(weight);
  const description =
    "Recall " +
    percent(m.recall) +
    ", false positive rate " +
    percent(m.fpr) +
    ". Precision " +
    (m.precision === null
      ? "is undefined because no examples are predicted positive"
      : percent(m.precision)) +
    ".";
  const { message, announce } = useAnnouncer(description);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Slider
        label="Decision threshold"
        min={0}
        max={100}
        step={1}
        value={threshold}
        format={scoreText}
        onChange={(n) => {
          setThreshold(n);
          announce();
        }}
      />
      <Slider
        label="Negatives per positive"
        min={1}
        max={10}
        step={1}
        value={weight}
        format={String}
        onChange={(n) => {
          setWeight(n);
          announce();
        }}
      />
      <p className="text-sm text-fg-muted">
        Each bar is centred on a score. Its height shows the share within that class. A centre on or
        to the right of the line makes the whole bar positive. Outlined bars meet the threshold.
      </p>
      <svg
        role="img"
        aria-label="Score distributions for positive and negative examples"
        aria-describedby={id + "hist"}
        className="w-full rounded-lg bg-surface-2 text-fg"
        viewBox="0 0 420 242"
      >
        <rect
          x={scoreX(threshold)}
          y="7"
          width={scoreX(100) - scoreX(threshold)}
          height="202"
          className="fill-accent"
          opacity=".13"
        />
        {[positives, negatives].map((freq, j) => (
          <g key={j} transform={"translate(0 " + j * 103 + ")"}>
            <text x="24" y="24" fontSize="16" fill="currentColor">
              {j ? "Actual negatives" : "Actual positives"}
            </text>
            {freq.map((n, i) => (
              <rect
                key={i}
                x={scoreX(scores[i]!) - 11}
                y={99 - 13 * n}
                width="22"
                height={13 * n}
                stroke={scores[i]! >= threshold ? "currentColor" : "none"}
                strokeWidth="2"
                fillOpacity={scores[i]! >= threshold ? 1 : 0.45}
                className={j ? "fill-danger" : "fill-accent"}
              />
            ))}
            <path d="M24 100H396" stroke="currentColor" opacity=".6" />
          </g>
        ))}
        {[28, 131].map((y) => (
          <line
            key={y}
            x1={scoreX(threshold)}
            x2={scoreX(threshold)}
            y1={y}
            y2={y + 76}
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
        ))}
        {[0, 20, 40, 60, 80, 100].map((t) => (
          <text key={t} x={scoreX(t)} y="229" textAnchor="middle" fontSize="15" fill="currentColor">
            {t / 100}
          </text>
        ))}
      </svg>
      <Summary id={id + "hist"}>
        {"There are 20 positives and " +
          20 * weight +
          " negatives. At " +
          scoreText(threshold) +
          ", " +
          m.tp +
          " positives and " +
          m.fp +
          " negatives meet the threshold."}
      </Summary>
      <table className="w-full table-fixed text-center text-sm tabular-nums">
        <caption className="mb-2 text-left font-medium">Confusion matrix</caption>
        <thead>
          <tr>
            <th scope="col">Actual</th>
            <th scope="col">Predict +</th>
            <th scope="col">Predict −</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Positive", m.tp, m.fn],
            ["Negative", m.fp, m.tn],
          ].map(([name, a, b]) => (
            <tr key={name}>
              <th scope="row" className="py-2">
                {name}
              </th>
              <td className="bg-surface-2">{a}</td>
              <td className="bg-surface-2">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Summary id={id}>{description}</Summary>
      <LiveStatus message={message} />
      <svg
        role="img"
        aria-label="ROC curve and selected operating point"
        aria-describedby={id}
        viewBox="0 0 420 282"
        className="w-full rounded-lg bg-surface-2 text-fg"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t} fontSize="15" fill="currentColor">
            <path
              d={"M48 " + cy(t) + "H366 M" + cx(t) + " 25V218"}
              stroke="currentColor"
              opacity=".22"
            />
            <text x="40" y={cy(t) + 5} textAnchor="end">
              {t}
            </text>
            <text x={cx(t)} y="240" textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        <text x="48" y="17" fontSize="15" fill="currentColor">
          Recall
        </text>
        <text x="207" y="268" fontSize="16" fill="currentColor" textAnchor="middle">
          False positive rate
        </text>
        <path d="M48 218L366 25" stroke="currentColor" strokeDasharray="6 6" />
        <polyline
          points={roc.map((p) => cx(p.fpr) + "," + cy(p.recall)).join(" ")}
          className="stroke-accent"
          strokeWidth="3"
          fill="none"
        />
        {roc.map((p, i) => (
          <circle key={i} cx={cx(p.fpr)} cy={cy(p.recall)} r="3.5" className="fill-accent" />
        ))}
        <circle
          cx={cx(m.fpr)}
          cy={cy(m.recall)}
          r="8"
          stroke="currentColor"
          strokeWidth="3"
          className="fill-surface-2"
        />
      </svg>
      <p className="text-sm text-fg-muted">
        Each dot represents a distinct set of predictions. Tied scores switch together. The ring
        marks your threshold. Try increasing the negative count at 0.50. False alarms multiply and
        precision falls, while both ROC coordinates stay fixed.
      </p>
    </div>
  );
}
