"use client";

import { useEffect, useState } from "react";
import { PythonRunner } from "./runner/python-runner";

const createWorker = () =>
  new Worker(new URL("./runner/python.worker.ts", import.meta.url), { type: "module" });

/** A Python runner for as long as the component lives. Nothing downloads until it is used. */
export function usePythonRunner() {
  const [waiting, setWaiting] = useState(false);
  const [runner] = useState(() => new PythonRunner(createWorker, setWaiting));
  useEffect(() => () => runner.dispose(), [runner]);
  return { runner, waiting };
}
