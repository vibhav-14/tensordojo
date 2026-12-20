import { MAX_INTEGRITY_EVENTS_PER_BATCH, type IntegrityEventInput } from "@tensordojo/shared";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { createIntegrityLog, MAX_QUEUED_EVENTS, type SendEvents } from "./integrity-log";

const NOW = new Date("2027-03-01T12:00:00.000Z");

function recorder(result: (batch: IntegrityEventInput[]) => Promise<unknown> = async () => ({})) {
  const calls: { events: IntegrityEventInput[]; keepalive: boolean }[] = [];
  const send: SendEvents = vi.fn((events, { keepalive }) => {
    calls.push({ events, keepalive });
    return result(events);
  });
  return { send, calls };
}

/** Lets rejected sends settle and re-queue. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createIntegrityLog", () => {
  // Catches: a flush sending more than the API accepts in one batch (so the whole batch is
  // refused and lost), or events going missing between batches.
  it("sends everything queued in batches the API accepts", () => {
    const { send, calls } = recorder();
    const log = createIntegrityLog(send, () => NOW);
    for (let i = 0; i < 120; i++) log.record("window_blur");

    log.flush();

    expect(calls.map((c) => c.events.length)).toEqual([MAX_INTEGRITY_EVENTS_PER_BATCH, 50, 20]);
    expect(calls.every((c) => !c.keepalive)).toBe(true);
    log.flush();
    expect(calls).toHaveLength(3);
  });

  // Catches: the flush on hiding or closing the tab using a request the browser cancels.
  it("passes keepalive through for a flush as the page goes away", () => {
    const { send, calls } = recorder();
    const log = createIntegrityLog(send, () => NOW);
    log.record("visibility_hidden");

    log.flush({ keepalive: true });

    expect(calls).toEqual([
      {
        events: [{ type: "visibility_hidden", clientTs: "2027-03-01T12:00:00.000Z" }],
        keepalive: true,
      },
    ]);
  });

  it("keeps an event's meta", () => {
    const { send, calls } = recorder();
    const log = createIntegrityLog(send, () => NOW);
    log.record("paste_blocked", { chars: 40 });
    log.flush();
    expect(calls[0]!.events).toEqual([
      { type: "paste_blocked", clientTs: "2027-03-01T12:00:00.000Z", meta: { chars: 40 } },
    ]);
  });

  // Catches: a dropped connection or a rate limit losing events for good, or a refusal that
  // will never change (the contest ended) being retried forever.
  it.each([
    { name: "a network failure", error: new ApiError(0, "NETWORK", "offline"), resent: true },
    { name: "a rate limit", error: new ApiError(429, "RATE_LIMITED", "slow down"), resent: true },
    { name: "a refusal", error: new ApiError(409, "VALIDATION", "not running"), resent: false },
  ])("after $name, resends only what may still be stored", async ({ error, resent }) => {
    let fail = true;
    const { send, calls } = recorder(async () => {
      if (fail) throw error;
      return {};
    });
    const log = createIntegrityLog(send, () => NOW);
    log.record("fullscreen_exit");
    log.flush();
    await settle();
    fail = false;

    log.flush();

    expect(calls.length).toBe(resent ? 2 : 1);
  });

  // Catches: a long outage growing the queue without bound.
  it("stops queueing at its cap", () => {
    const { send, calls } = recorder();
    const log = createIntegrityLog(send, () => NOW);
    for (let i = 0; i < MAX_QUEUED_EVENTS + 10; i++) log.record("window_focus");
    log.flush();
    expect(calls.reduce((n, c) => n + c.events.length, 0)).toBe(MAX_QUEUED_EVENTS);
  });
});
