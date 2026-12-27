// The Web Worker that runs a learner's Python: one worker per attempt (see python-runner.ts).
// Not bundled: Pyodide needs a module worker and Turbopack only makes classic ones, so
// scripts/prepare-python.ts writes this file and engine.ts to public/python/ as JavaScript.
// Restart `next dev` after changing either.
import { createEngine, PYTHON_SOURCES, type Engine } from "./engine.js";
import type { RunnerReply, RunnerRequest } from "./protocol";

/** Written into the served file by scripts/prepare-python.ts. */
declare const PYODIDE_VERSION: string;

const reply = (message: RunnerReply) => postMessage(message);

/** Ways out of the worker that the learner's code has no use for, removed once Python has started. */
const NETWORK_GLOBALS = [
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "WebTransport",
  "importScripts",
  "Worker",
  "BroadcastChannel",
  "indexedDB",
  "caches",
];

async function start(): Promise<Engine> {
  const base = `/pyodide/${PYODIDE_VERSION}/`;
  const [{ loadPyodide }, ...sources] = await Promise.all([
    import(`${base}pyodide.mjs`),
    ...PYTHON_SOURCES.map(async (name) => {
      const response = await fetch(`/python/${name}`);
      if (!response.ok) throw new Error(`/python/${name} answered ${response.status}`);
      return [name, await response.text()] as const;
    }),
  ]);
  // Pasted code should not be able to act as the signed-in learner. What stops it is the policy
  // this file is served with (lib/csp.ts): code that finds a way from Python into JavaScript can
  // still only connect to Python's own files. The empty `js` module and the names removed below
  // are there so that ordinary code fails early and clearly.
  const python = await loadPyodide({ indexURL: base, jsglobals: {} });
  const engine = await createEngine(python, Object.fromEntries(sources) as never);
  for (const name of NETWORK_GLOBALS) {
    Object.defineProperty(globalThis, name, { value: undefined, configurable: false });
  }
  return engine;
}

function answer(engine: Engine, request: RunnerRequest): RunnerReply {
  switch (request.type) {
    case "reference":
      return {
        type: "reference",
        answers: engine.reference(request.code, request.functionName, request.inputs),
      };
    case "load":
      return { type: "load", result: engine.load(request.code, request.functionName) };
    case "case":
      return {
        type: "case",
        result: engine.runCase(request.inputs, request.expectedJson, request.rtol, request.atol),
      };
  }
}

start().then(
  (engine) => {
    addEventListener("message", ({ data }: MessageEvent<RunnerRequest>) => {
      try {
        reply(answer(engine, data));
      } catch (error) {
        // The interpreter itself ended (os._exit, out of memory); it cannot be used again.
        reply({ type: "crashed", message: String(error) });
      }
    });
    reply({ type: "ready" });
  },
  (error: unknown) => reply({ type: "failed", message: String(error) }),
);
