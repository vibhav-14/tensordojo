// @vitest-environment node
// Runs real Python (Pyodide's Node build) over the published problems.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { JsonValue } from "@tensordojo/shared";
import { loadPyodide, version } from "pyodide";
import { beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { createEngine, PYTHON_SOURCES, type Engine } from "./engine";

const web = fileURLToPath(new URL("../../../", import.meta.url));
const problems = `${web}../../content/problems/`;

interface Problem {
  function?: { name: string };
  tolerance?: { rtol?: number; atol?: number };
}
interface StoredCase {
  id: string;
  inputs: JsonValue;
  expected: JsonValue;
}

let engine: Engine;

beforeAll(async () => {
  const python = await loadPyodide({ packageCacheDir: `${web}public/pyodide/${version}/` });
  const read = (name: string) => readFileSync(`${web}public/python/${name}`, "utf8");
  engine = await createEngine(
    python,
    Object.fromEntries(PYTHON_SOURCES.map((n) => [n, read(n)])) as Parameters<
      typeof createEngine
    >[1],
  );
}, 60_000);

describe("published function problems", () => {
  it("every reference solution passes every test", () => {
    const failures: string[] = [];
    let ran = 0;
    for (const slug of readdirSync(problems)) {
      const problem = parse(readFileSync(`${problems}${slug}/problem.yaml`, "utf8")) as Problem;
      if (!problem.function) continue;
      const cases = JSON.parse(
        readFileSync(`${problems}${slug}/tests.json`, "utf8"),
      ) as StoredCase[];
      const loaded = engine.load(
        readFileSync(`${problems}${slug}/solution.py`, "utf8"),
        problem.function.name,
      );
      if (loaded.status !== "ok") {
        failures.push(`${slug}: ${loaded.error}`);
        continue;
      }
      for (const c of cases) {
        ran += 1;
        const { rtol = 1e-6, atol = 1e-8 } = problem.tolerance ?? {};
        const result = engine.runCase(c.inputs, JSON.stringify(c.expected), rtol, atol);
        if (result.status !== "passed")
          failures.push(`${slug} ${c.id}: ${result.error ?? result.status}`);
      }
    }
    expect(failures).toEqual([]);
    expect(ran).toBeGreaterThan(1000);
  }, 120_000);
});

// Catches: a right answer marked wrong because JavaScript rounded a large integer on the way.
it("compares the reference solution's large integers exactly", () => {
  const code = "def f(x):\n    return x * 3\n";
  const inputs = { x: 9_007_199_254_740_881 };
  const [answer] = engine.reference(code, "f", [inputs])!;
  engine.load(code, "f");
  expect(engine.runCase(inputs, answer!, 0, 0).status).toBe("passed");
  expect(engine.runCase(inputs, JSON.stringify(JSON.parse(answer!)), 0, 0).status).toBe("failed");
});

describe("a learner's code", () => {
  const load = (code: string) => engine.load(code, "f");
  const run = (inputs: JsonValue = {}, expected: JsonValue = 1) =>
    engine.runCase(inputs, JSON.stringify(expected), 1e-6, 1e-8);

  it("fails with what it returned and printed", () => {
    expect(load("def f(x):\n    print('x is', x)\n    return x + 1").status).toBe("ok");
    expect(run({ x: 1 }, 5)).toMatchObject({ status: "failed", actual: 2, stdout: "x is 1\n" });
  });

  it("reports what it raised, with the line", () => {
    load("def f():\n    return {}['missing']");
    const result = run();
    expect(result).toMatchObject({ status: "error", error_type: "KeyError" });
    expect(result.error).toContain("line 2");
  });

  it("does not load with a syntax error, without the function or when loading raises", () => {
    expect(load("def f(:")).toMatchObject({ status: "compile_error", error_type: "SyntaxError" });
    expect(load("def g(): pass")).toMatchObject({ status: "compile_error" });
    expect(load("raise ValueError('no')")).toMatchObject({ status: "load_error" });
  });

  it("keeps nothing from the code loaded before", () => {
    load("secret = 1\ndef f(): return 1");
    load("def f(): return secret");
    expect(run()).toMatchObject({ status: "error", error_type: "NameError" });
  });

  // Catches: advice to import our files, which the judge does not have, passing in practice.
  it("cannot import the runner's own files", () => {
    for (const name of ["harness", "compare", "browser_runner"]) {
      expect(load(`import ${name}\ndef f(): return 1`)).toMatchObject({
        status: "load_error",
        error_type: "ModuleNotFoundError",
      });
    }
  });

  it("answers custom inputs with the reference solution, or null when it cannot", () => {
    const reference = "def f(x):\n    return 10 / x";
    expect(engine.reference(reference, "f", [{ x: 2 }, { x: 5 }])).toEqual(["5.0", "2.0"]);
    expect(engine.reference(reference, "f", [{ x: 0 }])).toBeNull();
  });
});
