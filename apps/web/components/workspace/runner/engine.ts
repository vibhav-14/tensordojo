import type { JsonValue } from "@tensordojo/shared";

/** The part of Pyodide used here, so tests can pass the Node build and this file needs no types from it. */
interface Python {
  loadPackage(names: string[], options?: { messageCallback?: () => void }): Promise<unknown>;
  runPython(code: string): unknown;
  FS: { writeFile(path: string, data: string): void };
  pyimport(name: string): RunnerModule;
}

/** python/browser_runner.py; every value crosses as JSON text. */
interface RunnerModule {
  reference(code: string, functionName: string, inputs: string): string;
  load(code: string, functionName: string): string;
  run_case(inputs: string, expected: string, rtol: number, atol: number): string;
}

export const PYTHON_SOURCES = ["harness.py", "compare.py", "browser_runner.py"] as const;

/** Why the solution could not be loaded, or `ok`. */
export interface LoadReply {
  status: "ok" | "compile_error" | "load_error";
  error: string | null;
  error_type: string | null;
}

export interface CaseReply {
  status: "passed" | "failed" | "error";
  actual: JsonValue;
  stdout: string;
  error: string | null;
  error_type: string | null;
}

export interface Engine {
  /** The reference solution's answers, or null when it fails on one of the inputs. */
  reference(code: string, functionName: string, inputs: JsonValue[]): JsonValue[] | null;
  load(code: string, functionName: string): LoadReply;
  runCase(inputs: JsonValue, expected: JsonValue, rtol: number, atol: number): CaseReply;
}

/** Loads NumPy and the runner's Python files into `python`. */
export async function createEngine(
  python: Python,
  sources: Record<(typeof PYTHON_SOURCES)[number], string>,
): Promise<Engine> {
  await python.loadPackage(["numpy"], { messageCallback: () => {} });
  python.runPython("import os, sys; os.makedirs('/runner'); sys.path.insert(0, '/runner')");
  for (const name of PYTHON_SOURCES) python.FS.writeFile(`/runner/${name}`, sources[name]);
  const runner = python.pyimport("browser_runner");
  // A learner's `import harness` should fail as it does on the judge.
  python.runPython(
    "sys.path.remove('/runner')\nfor name in ('harness', 'compare', 'browser_runner'): del sys.modules[name]",
  );
  return {
    reference: (code, functionName, inputs) =>
      JSON.parse(runner.reference(code, functionName, JSON.stringify(inputs))),
    load: (code, functionName) => JSON.parse(runner.load(code, functionName)),
    runCase: (inputs, expected, rtol, atol) =>
      JSON.parse(runner.run_case(JSON.stringify(inputs), JSON.stringify(expected), rtol, atol)),
  };
}
