"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { betaOnGrid, mean, normalise, updateAll, type EvidenceUpdate } from "./bayes-updater-math";
import { LiveStatus, SegmentedControl, Slider, Summary, useSvgId } from "./controls";
import { formatNumber, linearScale, round } from "./plot";
import { useAnnouncer } from "./use-announcer";

const WIDTH = 360;
const HEIGHT = 210;
const PAD = { left: 34, right: 8, top: 18, bottom: 24 };

type ScenarioKey = "detector" | "clicks" | "coin";
const SCENARIOS: readonly { value: ScenarioKey; label: string }[] = [
  { value: "detector", label: "Fraud detector" },
  { value: "clicks", label: "Ad click rate" },
  { value: "coin", label: "Unknown coin" },
];

/** Everything the learner can set about the prior and the likelihoods. */
interface Settings {
  /** Fraud detector: P(fraud), P(flag | fraud) and P(flag | legitimate). */
  baseRate: number;
  detection: number;
  falseAlarm: number;
  /** Ad click rate: the relative weight of each candidate rate. */
  weights: readonly [number, number, number];
  /** Unknown coin: the Beta(a, b) prior. */
  a: number;
  b: number;
}

const DEFAULT_SETTINGS: Settings = {
  baseRate: 0.005,
  detection: 0.9,
  falseAlarm: 0.04,
  weights: [5, 3, 2],
  a: 2,
  b: 2,
};

/** A second, independent check on the same transaction, with fixed likelihoods. */
const MISMATCH = { fraud: 0.7, legitimate: 0.05 };
const CLICK_RATES = [0.05, 0.1, 0.2];
const COIN_GRID = Array.from({ length: 11 }, (_, i) => i / 10);
const MAX_WEIGHT = 10;
const MAX_BETA = 20;
/** Cases imagined for the natural-frequency reading. */
const CASES = 100_000;

interface Scenario {
  hypotheses: string[];
  /** The number each hypothesis stands for, when it is one. */
  values: readonly number[] | null;
  /** Null when the learner gave no hypothesis any weight. */
  prior: number[] | null;
  outcomes: string[];
  /** table[h][e] = P(outcome e | hypothesis h). */
  table: number[][];
  example: { label: string; history: number[] };
}

const repeat = (outcome: number, times: number) => Array<number>(times).fill(outcome);

function buildScenario(key: ScenarioKey, s: Settings): Scenario {
  switch (key) {
    case "detector":
      return {
        hypotheses: ["Fraud", "Legitimate"],
        values: null,
        prior: [s.baseRate, 1 - s.baseRate],
        outcomes: ["Flagged", "Not flagged", "Device mismatch", "Device match"],
        table: [
          [s.detection, 1 - s.detection, MISMATCH.fraud, 1 - MISMATCH.fraud],
          [s.falseAlarm, 1 - s.falseAlarm, MISMATCH.legitimate, 1 - MISMATCH.legitimate],
        ],
        example: { label: "Flagged, then a mismatch", history: [0, 2] },
      };
    case "clicks":
      return {
        hypotheses: CLICK_RATES.map((rate) => `θ = ${formatNumber(rate, 2)}`),
        values: CLICK_RATES,
        prior: normalise(s.weights),
        outcomes: ["Click", "No click"],
        table: CLICK_RATES.map((rate) => [rate, 1 - rate]),
        example: { label: "3 clicks in 20 views", history: [...repeat(0, 3), ...repeat(1, 17)] },
      };
    case "coin":
      return {
        hypotheses: COIN_GRID.map((t) => `θ = ${formatNumber(t, 1)}`),
        values: COIN_GRID,
        prior: betaOnGrid(s.a, s.b, COIN_GRID),
        outcomes: ["Heads", "Tails"],
        table: COIN_GRID.map((t) => [t, 1 - t]),
        example: { label: "7 heads in 10 flips", history: [...repeat(0, 7), ...repeat(1, 3)] },
      };
  }
}

// Belief that is not certain never reads as if it were. Floating point rounds belief close to 1 up
// to 1, so certainty shows in the other hypotheses: they are all exactly 0.
const isCertain = (belief: readonly number[]) => belief.filter((p) => p > 0).length === 1;
/** A probability as a percentage, keeping small ones readable: 0.5%, 10.2%, 61%. */
function fmtPercent(p: number, certain = p === 1): string {
  const percent = Number((p * 100).toFixed(1));
  if (percent === 0 && p > 0) return "<0.1%";
  if (percent === 100 && !certain) return ">99.9%";
  return `${percent}%`;
}
/** Four decimals without trailing zeros, or powers of ten for smaller ones. */
function fmtProbability(p: number, certain = p === 1): string {
  if (p > 0 && p < 0.0001) return p.toExponential(1).replace("-", "−");
  const rounded = Number(p.toFixed(4));
  return rounded === 1 && !certain ? ">0.9999" : String(rounded);
}
const fmtCount = (n: number) => Math.round(n).toLocaleString("en-GB");

/** Beliefs closer than this are equal up to rounding. */
const TIE = 1e-9;

function describeBelief({ hypotheses, values }: Scenario, belief: readonly number[]): string {
  const certain = isCertain(belief);
  if (!values || hypotheses.length <= 3) {
    return hypotheses.map((name, i) => `${name} ${fmtPercent(belief[i]!, certain)}`).join(", ");
  }
  const highest = Math.max(...belief);
  const average = `with mean ${formatNumber(mean(values, belief), 3)}`;
  if (highest - Math.min(...belief) < TIE) {
    return `spread evenly over all ${hypotheses.length} values (${fmtPercent(highest)} each), ${average}`;
  }
  return `most on ${hypotheses[belief.indexOf(highest)]} (${fmtPercent(highest, certain)}), ${average}`;
}

/** "3 × Click, 17 × No click", in the order the outcomes are listed. */
function describeHistory(outcomes: readonly string[], history: readonly number[]): string {
  return outcomes
    .map((name, e) => ({ name, count: history.filter((x) => x === e).length }))
    .filter(({ count }) => count > 0)
    .map(({ name, count }) => `${count} × ${name}`)
    .join(", ");
}

const IMPOSSIBLE =
  "Every hypothesis that still had belief gives this evidence probability 0, so P(E) = 0 and Bayes' rule has nothing to divide by. Take evidence back or change the sliders.";

function describe(
  scenario: Scenario,
  history: readonly number[],
  last: EvidenceUpdate | null,
  belief: readonly number[] | null,
): string {
  if (!scenario.prior) return "Give at least one hypothesis some prior weight to start.";
  const prior = `Prior belief: ${describeBelief(scenario, scenario.prior)}.`;
  if (!last) return `${prior} No evidence yet, so the posterior is the prior.`;
  const evidence = `Evidence: ${describeHistory(scenario.outcomes, history)}.`;
  if (!belief) return `${prior} ${evidence} ${IMPOSSIBLE}`;
  return `${prior} ${evidence} The last piece had probability P(E) = ${fmtProbability(last.evidence)}. Posterior belief: ${describeBelief(scenario, belief)}.`;
}

/** Prior outlines and posterior bars, one pair for each hypothesis. */
function BeliefChart({
  scenario,
  prior,
  belief,
  summaryId,
}: {
  scenario: Scenario;
  prior: readonly number[] | null;
  belief: readonly number[] | null;
  summaryId: string;
}) {
  const titleId = useSvgId();
  const n = scenario.hypotheses.length;
  const top = Math.max(...(prior ?? []), ...(belief ?? [])) > 0.5 ? 1 : 0.5;
  const sy = linearScale([0, top], [HEIGHT - PAD.bottom, PAD.top]);
  const band = (WIDTH - PAD.left - PAD.right) / n;
  const barWidth = Math.min(56, band * 0.8);
  const base = HEIGHT - PAD.bottom;
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-labelledby={titleId}
      aria-describedby={summaryId}
      className="h-auto w-full rounded-md border border-border bg-bg"
    >
      <title id={titleId}>Belief in each hypothesis before and after the evidence</title>
      {[0, top / 2, top].map((p) => (
        <g key={p}>
          <line
            x1={PAD.left}
            x2={WIDTH - PAD.right}
            y1={sy(p)}
            y2={sy(p)}
            stroke={p === 0 ? "var(--border-strong)" : "var(--border)"}
          />
          <text
            x={PAD.left - 5}
            y={sy(p) + 3}
            textAnchor="end"
            fontSize={10}
            fill="var(--fg-muted)"
          >
            {fmtPercent(p)}
          </text>
        </g>
      ))}
      {scenario.hypotheses.map((name, i) => {
        const centre = PAD.left + band * (i + 0.5);
        const x = round(centre - barWidth / 2);
        const before = prior?.[i] ?? 0;
        const after = belief?.[i] ?? 0;
        return (
          <g key={name}>
            <rect
              x={x}
              y={round(sy(after))}
              width={round(barWidth)}
              height={round(base - sy(after))}
              fill="var(--accent)"
            />
            <rect
              x={x}
              y={round(sy(before))}
              width={round(barWidth)}
              height={round(base - sy(before))}
              fill="none"
              stroke="var(--fg-muted)"
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
            {belief && n <= 3 ? (
              <text
                x={round(centre)}
                y={round(sy(Math.max(after, before))) - 5}
                textAnchor="middle"
                fontSize={12}
                fill="var(--fg)"
              >
                {fmtPercent(after, isCertain(belief))}
              </text>
            ) : null}
            <text
              x={round(centre)}
              y={HEIGHT - 8}
              textAnchor="middle"
              fontSize={11}
              fill="var(--fg-muted)"
            >
              {n <= 3 ? name : formatNumber(scenario.values![i]!, 1)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const cellClasses = "py-1 pl-2 text-right font-mono";
const headClasses = "py-1 pl-2 text-right align-bottom font-medium";

function LikelihoodTable({ scenario, lastOutcome }: { scenario: Scenario; lastOutcome?: number }) {
  return (
    <table className="w-full text-xs tabular-nums">
      <caption className="mb-1 text-left text-sm font-medium text-fg">
        Likelihood table: P(evidence | hypothesis)
      </caption>
      <thead>
        <tr className="border-b border-border text-fg-muted">
          <th scope="col" className="py-1 text-left align-bottom font-medium">
            Hypothesis
          </th>
          {scenario.outcomes.map((name, e) => (
            <th key={name} scope="col" className={headClasses}>
              {name}
              {e === lastOutcome ? <span className="block text-fg">last used</span> : null}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="text-fg">
        {scenario.table.map((row, h) => (
          <tr key={h} className="border-b border-border last:border-b-0">
            <th scope="row" className="py-1 text-left font-normal">
              {scenario.hypotheses[h]}
            </th>
            {row.map((p, e) => (
              <td key={e} className={`${cellClasses} ${e === lastOutcome ? "bg-accent-soft" : ""}`}>
                {fmtProbability(p)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Bayes' rule written out for the last piece of evidence. */
function UpdateTable({ scenario, last }: { scenario: Scenario; last: EvidenceUpdate }) {
  return (
    <table className="w-full text-xs tabular-nums">
      <caption className="mb-1 text-left text-sm font-medium text-fg">
        The last update, step by step: {scenario.outcomes[last.outcome]}
      </caption>
      <thead>
        <tr className="border-b border-border text-fg-muted">
          <th scope="col" className="py-1 text-left align-bottom font-medium">
            Hypothesis
          </th>
          <th scope="col" className={headClasses}>
            Before
          </th>
          <th scope="col" className={headClasses}>
            × Likelihood
          </th>
          <th scope="col" className={headClasses}>
            = Product
          </th>
          <th scope="col" className={headClasses}>
            After
          </th>
        </tr>
      </thead>
      <tbody className="text-fg">
        {scenario.hypotheses.map((name, i) => (
          <tr key={name} className="border-b border-border">
            <th scope="row" className="py-1 text-left font-normal">
              {name}
            </th>
            <td className={cellClasses}>{fmtProbability(last.before[i]!)}</td>
            <td className={cellClasses}>{fmtProbability(last.likelihood[i]!)}</td>
            <td className={cellClasses}>{fmtProbability(last.joint[i]!)}</td>
            <td className={cellClasses}>
              {last.after ? fmtProbability(last.after[i]!, isCertain(last.after)) : "none"}
            </td>
          </tr>
        ))}
        <tr>
          <th scope="row" className="py-1 text-left font-normal" colSpan={3}>
            Total, P(E)
          </th>
          <td className={cellClasses}>{fmtProbability(last.evidence)}</td>
          <td className={cellClasses}>{last.after ? fmtProbability(1) : "none"}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** The same update as counts of imagined cases: one branch of the tree for each hypothesis. */
function NaturalFrequencies({ scenario, last }: { scenario: Scenario; last: EvidenceUpdate }) {
  const evidence = scenario.outcomes[last.outcome]!.toLowerCase();
  return (
    <div className="text-sm text-fg-muted">
      <p className="font-medium text-fg">In {fmtCount(CASES)} cases like this one</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {scenario.hypotheses.map((name, i) => (
          <li key={name}>
            {fmtCount(last.before[i]! * CASES)} are {name.toLowerCase()}, and{" "}
            {fmtCount(last.joint[i]! * CASES)} of those show “{evidence}”.
          </li>
        ))}
        <li>
          So {fmtCount(last.joint[0]! * CASES)} of the {fmtCount(last.evidence * CASES)} cases that
          show it are {scenario.hypotheses[0]!.toLowerCase()}.
        </li>
      </ul>
    </div>
  );
}

/** A prior over a list of hypotheses, updated by each piece of evidence the learner adds. */
export default function BayesUpdater() {
  const [scenarioKey, setScenarioKey] = useState<ScenarioKey>("detector");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  // Indices into the scenario's outcomes, oldest first.
  const [history, setHistory] = useState<readonly number[]>([]);
  const summaryId = useSvgId();

  const scenario = buildScenario(scenarioKey, settings);
  const { prior, outcomes, table, example } = scenario;
  const last = prior ? updateAll(prior, table, history) : null;
  const belief = last ? last.after : prior;
  const summary = describe(scenario, history, last, belief);
  const { message, announce } = useAnnouncer(summary);

  const set = (change: Partial<Settings>) => setSettings((current) => ({ ...current, ...change }));
  const changeHistory = (next: readonly number[]) => {
    setHistory(next);
    announce();
  };

  return (
    <div className="relative flex flex-col gap-4">
      <SegmentedControl
        legend="Question"
        value={scenarioKey}
        options={SCENARIOS}
        onChange={(next) => {
          setScenarioKey(next);
          changeHistory([]);
        }}
      />

      <BeliefChart scenario={scenario} prior={prior} belief={belief} summaryId={summaryId} />
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted" aria-label="Chart key">
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block size-2.5 border-[1.5px] border-dashed border-fg-muted"
          />{" "}
          prior
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 bg-accent" /> posterior
        </li>
      </ul>

      <div>
        <p className="mb-1.5 text-sm font-medium text-fg">Add a piece of evidence</p>
        <div role="group" aria-label="Add a piece of evidence" className="flex flex-wrap gap-2">
          {outcomes.map((name, e) => (
            <Button key={name} size="sm" onClick={() => changeHistory([...history, e])}>
              {name}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="Change the evidence" className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => changeHistory(example.history)}>
            {example.label}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => changeHistory(history.slice(0, -1))}>
            Take the last back
          </Button>
          <Button size="sm" variant="secondary" onClick={() => changeHistory([])}>
            Clear
          </Button>
        </div>
        <p className="mt-1.5 text-xs text-fg-muted">
          Pieces count as independent of each other once the hypothesis is fixed.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {scenarioKey === "detector" ? (
          <>
            <Slider
              label="Base rate of fraud"
              value={settings.baseRate}
              min={0}
              max={1}
              step={0.005}
              onChange={(baseRate) => set({ baseRate })}
              format={fmtPercent}
            />
            <Slider
              label="Fraud that is flagged"
              value={settings.detection}
              min={0}
              max={1}
              step={0.01}
              onChange={(detection) => set({ detection })}
              format={fmtPercent}
            />
            <Slider
              label="Legitimate that is flagged"
              value={settings.falseAlarm}
              min={0}
              max={1}
              step={0.01}
              onChange={(falseAlarm) => set({ falseAlarm })}
              format={fmtPercent}
            />
          </>
        ) : scenarioKey === "clicks" ? (
          CLICK_RATES.map((rate, i) => (
            <Slider
              key={rate}
              label={`Prior weight of ${formatNumber(rate, 2)}`}
              value={settings.weights[i]!}
              min={0}
              max={MAX_WEIGHT}
              step={1}
              onChange={(weight) => {
                const [first, second, third] = settings.weights;
                set({
                  weights: [
                    i === 0 ? weight : first,
                    i === 1 ? weight : second,
                    i === 2 ? weight : third,
                  ],
                });
              }}
              format={String}
            />
          ))
        ) : (
          <>
            <Slider
              label="Prior a (heads)"
              value={settings.a}
              min={1}
              max={MAX_BETA}
              step={1}
              onChange={(a) => set({ a })}
              format={String}
            />
            <Slider
              label="Prior b (tails)"
              value={settings.b}
              min={1}
              max={MAX_BETA}
              step={1}
              onChange={(b) => set({ b })}
              format={String}
            />
          </>
        )}
      </div>

      {scenarioKey === "coin" ? (
        <p className="text-sm text-fg-muted">{describeConjugate(settings, history)}</p>
      ) : null}

      <div className="grid items-start gap-4 md:grid-cols-2">
        <LikelihoodTable scenario={scenario} lastOutcome={last?.outcome} />
        {last ? <UpdateTable scenario={scenario} last={last} /> : null}
      </div>
      {scenarioKey === "detector" && last ? (
        <NaturalFrequencies scenario={scenario} last={last} />
      ) : null}

      <Summary id={summaryId}>{summary}</Summary>
      <LiveStatus message={message} />
    </div>
  );
}

/** The exact Beta posterior that the eleven grid points stand in for. */
function describeConjugate({ a, b }: Settings, history: readonly number[]): string {
  const heads = history.filter((outcome) => outcome === 0).length;
  const tails = history.length - heads;
  return (
    `With θ allowed to be any number from 0 to 1, the prior Beta(${a}, ${b}) becomes ` +
    `Beta(${a + heads}, ${b + tails}), with mean ${formatNumber((a + heads) / (a + b + heads + tails), 3)}. ` +
    "The bars show the same rule on eleven values of θ."
  );
}
