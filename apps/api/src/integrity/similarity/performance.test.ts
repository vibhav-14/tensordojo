import { describe, expect, it } from "vitest";
import { pick, seededRandom } from "./__fixtures__/random.js";
import { type Submission, findSimilarPairs } from "./similarity.js";

const SUBMISSIONS = 2_000;
const PLANTED_COPIES = 10;
/** "A few seconds" with headroom for a loaded CI machine; the measured time is logged. */
const TIME_LIMIT_MS = 10_000;

const OPERATORS = ["+", "-", "*", "//", "%", "^", "&", "|"];
const COMPARISONS = ["<", ">", "<=", ">=", "==", "!="];
const CALLS = ["max", "min", "abs", "len", "sum", "sorted"];

/** A random Python solution of about 60 lines: functions of loops, branches and arithmetic. */
function syntheticSolution(random: () => number): string {
  const names = Array.from({ length: 8 }, (_, i) => `v${i}_${Math.floor(random() * 1e6)}`);
  const name = () => pick(random, names);
  const value = () => (random() < 0.5 ? name() : String(Math.floor(random() * 100)));
  const expression = (): string => {
    const r = random();
    if (r < 0.3) return `${value()} ${pick(random, OPERATORS)} ${value()}`;
    if (r < 0.5) return `${pick(random, CALLS)}([${value()}, ${value()}])`;
    if (r < 0.7) return `${name()}[${value()} ${pick(random, OPERATORS)} ${value()}]`;
    return `(${value()} ${pick(random, OPERATORS)} ${expression()})`;
  };
  const statement = (indent: string, depth: number): string[] => {
    const r = random();
    if (depth < 2 && r < 0.2) {
      return [`${indent}for ${name()} in range(${value()}):`, ...block(indent + "    ", depth + 1)];
    }
    if (depth < 2 && r < 0.4) {
      const test = `${value()} ${pick(random, COMPARISONS)} ${expression()}`;
      return [`${indent}if ${test}:`, ...block(indent + "    ", depth + 1)];
    }
    if (r < 0.5) return [`${indent}${name()}.append(${expression()})`];
    return [`${indent}${name()} ${pick(random, ["=", "+=", "-="])} ${expression()}`];
  };
  const block = (indent: string, depth: number) =>
    Array.from({ length: 1 + Math.floor(random() * 3) }, () => statement(indent, depth)).flat();
  const functions = Array.from({ length: 4 }, (_, f) => [
    `def f${f}_${Math.floor(random() * 1e6)}(${name()}, ${name()}):`,
    ...block("    ", 0),
    ...block("    ", 0),
    `    return ${expression()}`,
    "",
  ]);
  return ["import sys", "", ...functions.flat(), "print(f0(1, 2))"].join("\n");
}

/** A copy a cheater would hand in: every function reversed in order, every name changed. */
function disguisedCopy(source: string): string {
  const [header, ...rest] = source.split(/\n(?=def )/);
  const last = rest.pop()!;
  const [lastDef, call] = last.split(/\n(?=print\()/);
  const reordered = [header, lastDef, ...rest.reverse(), call].join("\n");
  return reordered.replace(
    /\b(v\d+|f\d+)_(\d+)\b/g,
    (_m, stem: string, n: string) => `${stem}x${n}`,
  );
}

describe("findSimilarPairs at contest scale", () => {
  it(`compares ${SUBMISSIONS} submissions in a few seconds and finds the planted copies`, () => {
    const random = seededRandom(2026);
    const submissions: Submission[] = Array.from(
      { length: SUBMISSIONS - PLANTED_COPIES },
      (_, i) => ({
        id: `s${i}`,
        language: "python",
        source: syntheticSolution(random),
      }),
    );
    for (let i = 0; i < PLANTED_COPIES; i++) {
      submissions.push({
        id: `copy-of-s${i}`,
        language: "python",
        source: disguisedCopy(submissions[i]!.source),
      });
    }

    const started = performance.now();
    const { pairs: flagged, unscorable } = findSimilarPairs(submissions);
    const elapsed = performance.now() - started;
    console.info(`findSimilarPairs: ${SUBMISSIONS} submissions in ${Math.round(elapsed)} ms`);

    const planted = Array.from({ length: PLANTED_COPIES }, (_, i) => `s${i}~copy-of-s${i}`);
    expect(flagged.map((p) => `${p.a}~${p.b}`).sort()).toEqual(planted.sort());
    expect(unscorable).toEqual([]);
    expect(elapsed).toBeLessThan(TIME_LIMIT_MS);
  });
});
