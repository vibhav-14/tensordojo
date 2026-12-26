/// <reference lib="webworker" />
import { getDefinition } from "../definitions";
import { SimHost } from "./host";
import type { BaseInputs } from "./model";
import type { SimCommand } from "./protocol";

const TICK_MS = 1000 / 60;

let host: SimHost<BaseInputs, string> | undefined;

self.addEventListener("message", ({ data }: MessageEvent<SimCommand<BaseInputs>>) => {
  if (data.type === "init") {
    host = new SimHost(
      getDefinition(data.key),
      data.seed,
      (frame) => self.postMessage(frame),
      () => performance.now(),
    );
    return;
  }
  host?.handle(data);
});

setInterval(() => host?.tick(), TICK_MS);
