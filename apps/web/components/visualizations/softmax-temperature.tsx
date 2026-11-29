"use client";

import { useState } from "react";
import { AlertIcon, CrossIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedControl, Slider, Summary, useSvgId } from "./controls";
import { formatNumber } from "./plot";
import { naiveSoftmax, stableSoftmax, type SoftmaxSteps } from "./softmax-math";

const MIN_LOGITS = 3;
const MAX_LOGITS = 6;
/** Wide enough to push exp past its overflow point (709.78) even at temperature 1. */
const LOGIT_LIMIT = 1000;
const DEFAULT_LOGITS = [2, 1, 0.5, -1];

type Method = "stable" | "naive";

const METHOD_OPTIONS = [
  { value: "stable", label: "Stable: subtract the max" },
  { value: "naive", label: "Naive: exp directly" },
] as const;

const fmtTemperature = (t: number) => formatNumber(t, 1);

/** A finite number within the allowed range, or null while the box holds something else. */
function parseLogit(text: string): number | null {
  if (text.trim() === "") return null;
  const value = Number(text);
  return Number.isFinite(value) && Math.abs(value) <= LOGIT_LIMIT ? value : null;
}

function argmax(values: readonly number[]): number {
  return values.reduce((best, v, i) => (v > values[best]! ? i : best), 0);
}

function describe(logits: number[], temperature: number, method: Method, steps: SoftmaxSteps) {
  const t = fmtTemperature(temperature);
  if (steps.overflow) {
    const stable = stableSoftmax(logits, temperature);
    const top = argmax(stable.probabilities);
    return (
      `Temperature ${t}, naive computation: exp of the largest scaled logit ` +
      `(${formatNumber(Math.max(...steps.scaled), 1)}) is too big for a double and becomes ` +
      `Infinity, so every probability is NaN. The stable computation subtracts the maximum first ` +
      `and gives logit ${top + 1} a probability of ${formatNumber(stable.probabilities[top]!)}.`
    );
  }
  const top = argmax(steps.probabilities);
  const spread =
    temperature > 1
      ? "A temperature above 1 flattens the distribution."
      : temperature < 1
        ? "A temperature below 1 sharpens the distribution."
        : "At temperature 1 this is the plain softmax.";
  return (
    `Temperature ${t}, ${method} computation: logit ${top + 1} (value ${formatNumber(logits[top]!, 2)}) ` +
    `has the largest probability, ${formatNumber(steps.probabilities[top]!)}, and the ` +
    `${logits.length} probabilities sum to 1. ${spread}`
  );
}

/** Editable logits, a temperature, and the probabilities softmax makes of them, naive or stable. */
export default function SoftmaxTemperature() {
  const [logits, setLogits] = useState(DEFAULT_LOGITS);
  // What each box shows; it may briefly hold text that is not yet a number ("-", "1e").
  const [drafts, setDrafts] = useState(() => DEFAULT_LOGITS.map(String));
  const [temperature, setTemperature] = useState(1);
  const [method, setMethod] = useState<Method>("stable");
  const summaryId = useSvgId();
  const errorId = useSvgId();
  const captionId = useSvgId();

  const steps =
    method === "stable" ? stableSoftmax(logits, temperature) : naiveSoftmax(logits, temperature);
  const naiveOverflows = naiveSoftmax(logits, temperature).overflow;

  const editLogit = (index: number, text: string) => {
    setDrafts((current) => current.map((d, i) => (i === index ? text : d)));
    const value = parseLogit(text);
    if (value !== null) setLogits((current) => current.map((z, i) => (i === index ? value : z)));
  };

  // Leaving a box that holds no number puts back the last value that was used.
  const settleLogit = (index: number) => {
    setDrafts((current) => current.map((d, i) => (i === index ? String(logits[index]) : d)));
  };

  const addLogit = () => {
    setLogits((current) => [...current, 0]);
    setDrafts((current) => [...current, "0"]);
  };

  const removeLogit = (index: number) => {
    setLogits((current) => current.filter((_, i) => i !== index));
    setDrafts((current) => current.filter((_, i) => i !== index));
  };

  return (
    // relative: keeps sr-only (absolutely positioned) text inside a scrolling pane.
    <div className="relative flex flex-col gap-5">
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-fg">
          Logits ({MIN_LOGITS} to {MAX_LOGITS})
        </legend>
        <ol className="flex flex-col gap-2">
          {drafts.map((draft, i) => {
            const invalid = parseLogit(draft) === null;
            return (
              <li key={i} className="flex items-center gap-2">
                <label
                  htmlFor={`${summaryId}-logit-${i}`}
                  className="w-16 shrink-0 text-sm text-fg-muted"
                >
                  Logit {i + 1}
                </label>
                <Input
                  id={`${summaryId}-logit-${i}`}
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={-LOGIT_LIMIT}
                  max={LOGIT_LIMIT}
                  value={draft}
                  aria-invalid={invalid || undefined}
                  aria-describedby={invalid ? errorId : undefined}
                  onChange={(event) => editLogit(i, event.target.value)}
                  onBlur={() => settleLogit(i)}
                  className="min-w-0 flex-1 font-mono tabular-nums"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove logit ${i + 1}`}
                  disabled={drafts.length <= MIN_LOGITS}
                  onClick={() => removeLogit(i)}
                >
                  <CrossIcon />
                </Button>
              </li>
            );
          })}
        </ol>
        {drafts.some((d) => parseLogit(d) === null) ? (
          <p id={errorId} className="mt-2 text-sm text-danger">
            Enter a number between −{LOGIT_LIMIT} and {LOGIT_LIMIT}; the last valid value is used
            until then.
          </p>
        ) : null}
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          disabled={drafts.length >= MAX_LOGITS}
          onClick={addLogit}
        >
          Add logit
        </Button>
      </fieldset>

      <Slider
        label="Temperature T"
        value={temperature}
        min={0.1}
        max={5}
        step={0.1}
        onChange={setTemperature}
        format={fmtTemperature}
      />

      <SegmentedControl
        legend="Computation"
        value={method}
        options={METHOD_OPTIONS}
        onChange={setMethod}
      />

      {naiveOverflows ? (
        <p className="flex items-start gap-2 rounded-md border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-fg">
          <AlertIcon className="mt-0.5 shrink-0 text-danger" />
          {method === "naive"
            ? "Overflow: exp of a scaled logit above about 709.78 is Infinity, and Infinity divided by Infinity is NaN."
            : "The naive formula would overflow here. Subtracting the maximum keeps every exponent at or below 0, so nothing overflows."}
        </p>
      ) : null}

      <figure
        aria-labelledby={captionId}
        aria-describedby={summaryId}
        className="flex flex-col gap-2"
      >
        <figcaption id={captionId} className="text-sm font-medium text-fg">
          Probabilities
        </figcaption>
        <ul className="flex flex-col gap-1.5">
          {steps.probabilities.map((p, i) => (
            <li key={i} className="grid grid-cols-[4rem_1fr_3.5rem] items-center gap-2 text-sm">
              <span className="text-fg-muted">Logit {i + 1}</span>
              <span aria-hidden="true" className="h-4 overflow-hidden rounded-sm bg-surface-2">
                <span
                  className="block h-full rounded-sm bg-accent motion-safe:transition-[width] motion-safe:duration-200"
                  style={{ width: `${Number.isNaN(p) ? 0 : p * 100}%` }}
                />
              </span>
              <span className="text-right font-mono text-fg tabular-nums">{formatNumber(p)}</span>
            </li>
          ))}
        </ul>
      </figure>

      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <caption className="mb-1 text-left text-xs text-fg-subtle">
            {method === "stable"
              ? `Shift: the largest z / T, ${formatNumber(steps.shift)}, is subtracted before exp.`
              : "No shift: exp is applied to z / T directly."}
          </caption>
          <thead>
            <tr className="border-b border-border text-left text-xs text-fg-subtle">
              <th scope="col" className="py-1.5 pr-3 font-medium">
                Logit
              </th>
              <th scope="col" className="py-1.5 pr-3 text-right font-medium">
                z / T
              </th>
              <th scope="col" className="py-1.5 pr-3 text-right font-medium">
                {method === "stable" ? "exp(z / T − shift)" : "exp(z / T)"}
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                p
              </th>
            </tr>
          </thead>
          <tbody className="text-fg-muted">
            {steps.scaled.map((z, i) => (
              <tr key={i} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                  {i + 1}
                </th>
                <td className="py-1.5 pr-3 text-right font-mono">{formatNumber(z, 2)}</td>
                <td className="py-1.5 pr-3 text-right font-mono">{formatNumber(steps.exps[i]!)}</td>
                <td className="py-1.5 text-right font-mono">
                  {formatNumber(steps.probabilities[i]!)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Summary id={summaryId}>{describe(logits, temperature, method, steps)}</Summary>
    </div>
  );
}
