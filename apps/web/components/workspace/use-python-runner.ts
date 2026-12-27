"use client";

import { useEffect, useState } from "react";
import { PythonRunner } from "./runner/python-runner";

// runner/python.worker.ts, as scripts/prepare-python.ts serves it.
const createWorker = () => new Worker("/python/python.worker.js", { type: "module" });

/** A Python runner for as long as the component lives. Nothing downloads until it is used. */
export function usePythonRunner() {
  const [waiting, setWaiting] = useState(false);
  const [runner] = useState(() => new PythonRunner(createWorker, setWaiting));
  useEffect(() => {
    runner.open();
    return () => runner.dispose();
  }, [runner]);
  return { runner, waiting };
}
