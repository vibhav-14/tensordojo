import type { SimFrame, SimPort } from "./protocol";

/** Starts the simulation worker for a sim, paused at time zero. */
export function connectSim<I, K extends string>(key: string, seed: number): SimPort<I, K> {
  const worker = new Worker(new URL("./sim.worker.ts", import.meta.url), { type: "module" });
  const port: SimPort<I, K> = {
    send: (command) => worker.postMessage(command),
    listen(onFrame, onError) {
      worker.onmessage = ({ data }: MessageEvent<SimFrame<K>>) => onFrame(data);
      worker.onerror = onError;
      worker.onmessageerror = onError;
    },
    close: () => worker.terminate(),
  };
  port.send({ type: "init", key, seed });
  return port;
}
