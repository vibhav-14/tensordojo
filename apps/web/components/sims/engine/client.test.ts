import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { armDefinition } from "../two-link-arm/model";
import { HISTORY_SECONDS, SimClient } from "./client";
import type { SimFrame, SimPort } from "./protocol";

type Key = "q1";
const sample = (t: number) => ({ step: t, t, channels: { q1: t }, force: [0, 0, 0] as const });

function connect() {
  let emit!: (frame: SimFrame<Key>) => void;
  let fail!: () => void;
  const send = vi.fn();
  const port: SimPort<unknown, Key> = {
    send,
    listen: (onFrame, onError) => void ([emit, fail] = [onFrame, onError]),
    close: vi.fn(),
  };
  // Only the definition's inputs are used here.
  const client = new SimClient(armDefinition as never, port as never, 1) as SimClient<never, Key>;
  const frame = (patch: Partial<SimFrame<Key>>) =>
    emit({ run: 0, playing: true, speed: 1, seed: 1, samples: [], ...patch });
  return { client, frame, fail: () => fail(), send };
}

beforeEach(() => void vi.useFakeTimers({ toFake: ["performance"] }));
afterEach(() => void vi.useRealTimers());

describe("SimClient", () => {
  // Catches: memory growing for as long as a sim plays, or a reset leaving the old run plotted.
  it("keeps a rolling window of the current run only", () => {
    const { client, frame } = connect();
    for (let t = 0; t <= 30; t++) frame({ samples: [sample(t)] });
    expect(client.history[0]!.t).toBe(30 - HISTORY_SECONDS);
    expect(client.latest!.t).toBe(30);
    frame({ run: 1, samples: [sample(0)] });
    expect(client.history.map((s) => s.t)).toEqual([0]);
  });

  // Catches: a slider moved while paused leaving the readout stale, or plotting one time twice.
  it("replaces the current sample when a paused sim sends it again", () => {
    const { client, frame } = connect();
    frame({ playing: false, samples: [sample(0)] });
    frame({ playing: false, samples: [sample(1)] });
    frame({ playing: false, samples: [{ ...sample(1), channels: { q1: 9 } }] });
    expect(client.history.map((s) => s.channels.q1)).toEqual([0, 9]);
    expect(client.getSnapshot().sample!.channels.q1).toBe(9);
  });

  // Catches: React rendering the whole page 60 times a second, or a paused page showing a
  // readout from up to 200 ms before the pause.
  it("throttles the readout while playing but shows a pause at once", () => {
    const { client, frame } = connect();
    const onChange = vi.fn();
    frame({ samples: [sample(0)] });
    client.subscribe(onChange);
    for (let i = 1; i <= 10; i++) {
      vi.advanceTimersByTime(16);
      frame({ samples: [sample(i)] });
    }
    expect(onChange).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    frame({ samples: [sample(11)] });
    expect(onChange).toHaveBeenCalledTimes(1);
    frame({ samples: [sample(12)] });
    frame({ playing: false });
    expect(client.getSnapshot()).toMatchObject({ playing: false, sample: { t: 12 } });
  });

  // Catches: a crashed worker leaving the page looking alive but frozen.
  it("reports a crashed sim", () => {
    const { client, fail } = connect();
    fail();
    expect(client.getSnapshot()).toMatchObject({ failed: true, playing: false });
  });
});
