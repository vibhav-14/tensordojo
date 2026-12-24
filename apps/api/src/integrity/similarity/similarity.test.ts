import { describe, expect, it } from "vitest";
import * as F from "./__fixtures__/solutions.js";
import {
  DEFAULT_OPTIONS,
  type LineRange,
  type Submission,
  comparePair,
  compareWithReferences,
  findSimilarPairs,
  pairScore,
} from "./similarity.js";
import type { Language } from "./tokens.js";

const py = (id: string, source: string): Submission => ({ id, language: "python", source });
const cpp = (id: string, source: string): Submission => ({ id, language: "cpp", source });

/** Renames whole words, the way a copier renames variables and functions. */
const rename = (source: string, names: Record<string, string>) =>
  source.replace(/\b[A-Za-z_]\w*\b/g, (word) => names[word] ?? word);

/** Adds a comment to every code line, blank lines between, and spaces inside brackets. */
function addNoise(source: string, language: Language) {
  const comment = language === "python" ? "  # note" : " // note";
  return source
    .split("\n")
    .map((line) => (line.trim() === "" || line.trimEnd().endsWith("\\") ? line : line + comment))
    .join("\n\n")
    .replaceAll("(", "( ")
    .replaceAll(")", " )");
}

/** PY_KADANE with its three functions in reverse order. */
const reorderedKadane = () => {
  const [imports, ...defs] = F.PY_KADANE.split(/\n(?=def )/);
  const last = defs.pop()!;
  const [mainDef, call] = last.split(/\n(?=main\(\))/);
  return [imports, mainDef, ...defs.reverse(), call].join("\n");
};

/** CPP_BINARY_SEARCH with its helper moved below main, behind a declaration. */
const reorderedBinarySearch = () => {
  const helper = /static bool fits[\s\S]*?\n}\n/.exec(F.CPP_BINARY_SEARCH)![0];
  const declaration = "static bool fits(const std::vector<ll>& pre, int len, ll cap);\n";
  return F.CPP_BINARY_SEARCH.replace(helper, declaration) + "\n" + helper;
};

describe("comparePair finds disguised copies", () => {
  // Each row is a disguise a copier really uses; all must leave the copy flagged.
  it.each([
    [
      "python, renamed",
      py("a", F.PY_BFS_MATRIX),
      py(
        "b",
        rename(F.PY_BFS_MATRIX, {
          grid: "board",
          dist: "d",
          queue: "q",
          rows: "H",
          cols: "W",
          nr: "y2",
          nc: "x2",
          main: "run",
        }),
      ),
    ],
    ["python, reordered functions", py("a", F.PY_KADANE), py("b", reorderedKadane())],
    [
      "python, comments and whitespace",
      py("a", F.PY_BFS_MATRIX),
      py("b", addNoise(F.PY_BFS_MATRIX, "python")),
    ],
    ["python, all of them at once", py("a", F.PY_KADANE), py("b", F.PY_KADANE_DISGUISED)],
    [
      "c++, renamed",
      cpp("a", F.CPP_DIJKSTRA),
      cpp(
        "b",
        rename(F.CPP_DIJKSTRA, {
          adj: "g",
          dist: "best",
          pq: "heap",
          INF: "BIG",
          u: "from",
          v: "to",
          w: "len",
        }),
      ),
    ],
    ["c++, reordered functions", cpp("a", F.CPP_BINARY_SEARCH), cpp("b", reorderedBinarySearch())],
    [
      "c++, comments and whitespace",
      cpp("a", F.CPP_DIJKSTRA),
      cpp("b", addNoise(F.CPP_DIJKSTRA, "cpp")),
    ],
    ["c++, all of them at once", cpp("a", F.CPP_WINDOW), cpp("b", F.CPP_WINDOW_DISGUISED)],
  ])("%s", (_name, a, b) => {
    const pair = comparePair(a, b);
    expect(pair.jaccard).toBeGreaterThanOrEqual(DEFAULT_OPTIONS.jaccardThreshold);
    expect(findSimilarPairs([a, b]).pairs).toHaveLength(1);
  });
});

describe("findSimilarPairs over a realistic problem set", () => {
  const corpus = [
    py("kadane", F.PY_KADANE),
    py("kadane-copy", F.PY_KADANE_DISGUISED),
    py("prefix-min", F.PY_PREFIX_MIN),
    py("bfs-matrix", F.PY_BFS_MATRIX),
    py("bfs-levels", F.PY_BFS_LEVELS),
    cpp("window", F.CPP_WINDOW),
    cpp("window-copy", F.CPP_WINDOW_DISGUISED),
    cpp("binary-search", F.CPP_BINARY_SEARCH),
    cpp("dijkstra", F.CPP_DIJKSTRA),
    cpp("dijkstra-set", F.CPP_DIJKSTRA_SET),
  ];

  it("flags the copies and leaves independent solutions to the same problem below threshold", () => {
    const flagged = findSimilarPairs(corpus).pairs.map((p) => `${p.a}~${p.b}`);
    expect(flagged.sort()).toEqual(["kadane~kadane-copy", "window~window-copy"]);
  });

  it.each([
    ["kadane", "prefix-min"],
    ["bfs-matrix", "bfs-levels"],
    ["window", "binary-search"],
    ["dijkstra", "dijkstra-set"],
  ])("independent %s and %s stay well under both thresholds", (x, y) => {
    const byId = new Map(corpus.map((s) => [s.id, s]));
    const pair = comparePair(byId.get(x)!, byId.get(y)!);
    // Half the threshold leaves a margin, so threshold tuning has room before these flag.
    expect(pair.jaccard).toBeLessThan(DEFAULT_OPTIONS.jaccardThreshold / 2);
    expect(pairScore(pair)).toBeLessThan(DEFAULT_OPTIONS.containmentThreshold / 2);
  });

  it("ranks the strongest evidence first", () => {
    const partial = py("kadane-partial", F.PY_KADANE.replace(/def main[\s\S]*/, F.PY_PREFIX_MIN));
    const ranked = findSimilarPairs([...corpus, partial]).pairs;
    const scores = ranked.map(pairScore);
    expect(ranked.length).toBeGreaterThanOrEqual(3);
    expect(scores).toEqual([...scores].sort((x, y) => y - x));
  });
});

describe("boilerplate suppression", () => {
  const bisect = py("bisect", F.PY_STARTER_FILLED_BISECT);
  const counting = py("counting", F.PY_STARTER_FILLED_COUNTING);

  it("flags two independent fillings of the same starter code when it is not declared", () => {
    // The failure suppression exists to prevent: the starter alone makes them look copied.
    expect(findSimilarPairs([bisect, counting]).pairs).toHaveLength(1);
  });

  it("ignores matches inside the declared starter code", () => {
    const options = { boilerplate: [{ language: "python" as const, source: F.PY_STARTER }] };
    expect(findSimilarPairs([bisect, counting], options).pairs).toEqual([]);
    expect(comparePair(bisect, counting, options).jaccard).toBeLessThan(0.1);
  });

  it("still flags a copy of the part written by the contestant", () => {
    const copy = py(
      "copy",
      rename(F.PY_STARTER_FILLED_COUNTING, { tally: "cnt", running: "acc", at_most: "le" }),
    );
    const options = { boilerplate: [{ language: "python" as const, source: F.PY_STARTER }] };
    expect(findSimilarPairs([counting, copy], options).pairs).toHaveLength(1);
  });
});

describe("containment", () => {
  it("flags a solution pasted inside a much longer file, which Jaccard alone misses", () => {
    const padding = F.PY_BFS_MATRIX.replace("def main():", "def unused_helper():").replace(
      /\nmain\(\)\n$/,
      "\n",
    );
    const host = py("host", padding + "\n" + F.PY_KADANE_DISGUISED);
    const pair = comparePair(py("kadane", F.PY_KADANE), host);
    expect(pair.containmentAInB).toBeGreaterThanOrEqual(0.9);
    expect(pair.jaccard).toBeLessThan(DEFAULT_OPTIONS.jaccardThreshold);
    expect(findSimilarPairs([py("kadane", F.PY_KADANE), host]).pairs).toHaveLength(1);
  });
});

describe("matched regions", () => {
  const A = [
    "import sys", //                                           1
    "", //                                                     2
    "LIMIT = 10 ** 6", //                                      3
    "def score(items, bonus):", //                             4
    "    total = 0", //                                        5
    "    for item in items:", //                               6
    "        if item % 2 == 0:", //                            7
    "            total += item * bonus", //                    8
    "        else:", //                                        9
    "            total -= item", //                            10
    "    return max(total, 0) if items else -1", //            11
    "", //                                                     12
    "print(score(list(range(5)), 2))", //                      13
  ].join("\n");
  const B = [
    "# helper first", //                                       1
    "from functools import reduce", //                         2
    "def product_of(nums):", //                                3
    "    return reduce(lambda p, q: p * q, nums, 1)", //       4
    "", //                                                     5
    "def weigh(values, factor):", //                           6
    "    acc = 0", //                                          7
    "    for v in values:", //                                 8
    "        if v % 2 == 0:", //                               9
    "            acc += v * factor", //                        10
    "        else:", //                                        11
    "            acc -= v", //                                 12
    "    return max(acc, 0) if values else -1", //             13
    "", //                                                     14
    "result = weigh([4, 5], 3) + product_of([2, 3])", //       15
    "print(result)", //                                        16
  ].join("\n");

  it("are the copied function's lines in each file, so a reviewer can line them up", () => {
    expect(comparePair(py("a", A), py("b", B)).regions).toEqual([
      { a: { start: 4, end: 11 }, b: { start: 6, end: 13 } },
    ]);
  });

  it("pair each moved function with its new place when functions are reordered", () => {
    const regions = comparePair(py("a", F.PY_KADANE), py("b", reorderedKadane())).regions;
    // Lines of each function in PY_KADANE, then in the copy that reverses their order.
    const moved = [
      { a: { start: 3, end: 4 }, b: { start: 17, end: 18 } },
      { a: { start: 6, end: 13 }, b: { start: 8, end: 15 } },
      { a: { start: 15, end: 18 }, b: { start: 3, end: 6 } },
    ];
    const covers = (outer: LineRange, inner: LineRange) =>
      outer.start <= inner.start && outer.end >= inner.end;
    for (const fn of moved) {
      expect(regions.some((r) => covers(r.a, fn.a) && covers(r.b, fn.b))).toBe(true);
    }
    // The copy kept each function's line layout, so each region spans as many lines in both.
    for (const r of regions) expect(Math.abs(r.a.end - r.a.start - (r.b.end - r.b.start))).toBe(0);
  });
});

describe("compareWithReferences", () => {
  const references = [
    py("model-1", F.PY_KADANE),
    py("model-2", F.PY_BFS_MATRIX),
    cpp("model-3", F.CPP_DIJKSTRA),
  ];

  it("gives each submission its closest reference, strongest first, flagging only close ones", () => {
    const { matches: results } = compareWithReferences(
      [
        py("honest-bfs", F.PY_BFS_LEVELS),
        cpp("from-model", rename(F.CPP_DIJKSTRA, { adj: "edges", dist: "d", pq: "heap" })),
        py("honest-kadane", F.PY_PREFIX_MIN),
      ],
      references,
    );
    const [top, ...rest] = results;
    expect([top!.submissionId, top!.best?.b, top!.flagged]).toEqual([
      "from-model",
      "model-3",
      true,
    ]);
    expect(top!.score).toBeGreaterThan(0.9);
    expect(rest.map((r) => r.submissionId).sort()).toEqual(["honest-bfs", "honest-kadane"]);
    for (const honest of rest) {
      expect(honest.flagged).toBe(false);
      expect(honest.score).toBeLessThan(DEFAULT_OPTIONS.containmentThreshold / 2);
    }
  });

  it("reports no reference for a submission that shares nothing with any", () => {
    const [result] = compareWithReferences(
      [cpp("tiny", "int main() { return 0; }")],
      references,
    ).matches;
    expect(result).toEqual({ submissionId: "tiny", best: null, score: 0, flagged: false });
  });
});

describe("options", () => {
  it("keeps the default for an option passed as undefined", () => {
    const a = py("a", F.PY_KADANE);
    const b = py("b", F.PY_KADANE_DISGUISED);
    expect(comparePair(a, b, { k: undefined, w: undefined })).toEqual(comparePair(a, b));
  });

  it.each([{ k: 0 }, { w: -1 }, { k: 2.5 }])("rejects an unusable window size %o", (options) => {
    // k = 0 would hash empty k-grams and match every file with every other.
    expect(() => comparePair(py("a", "x = 1"), py("b", "y = 2"), options)).toThrow(RangeError);
  });
});
