import { MAX_INTEGRITY_EVENTS_PER_BATCH, type IntegrityEventBatchDto } from "@tensordojo/shared";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { createIntegrityLog, MAX_QUEUED_EVENTS, type SendEvents } from "./integrity-log";

type Batch = Omit<IntegrityEventBatchDto, "userId">;

const NOW = new Date("2027-03-01T12:00:00.000Z");

function recorder(result: (batch: Batch) => Promise<unknown> = async () => ({})) {
  const calls: (Batch & { keepalive: boolean })[] = [];
  const send: SendEvents = vi.fn((batch, { keepalive }) => {
    calls.push({ ...batch, keepalive });
    return result(batch);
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
        sessionId: expect.any(String),
        sentAt: "2027-03-01T12:00:00.000Z",
        events: [{ seq: 0, type: "visibility_hidden", clientTs: "2027-03-01T12:00:00.000Z" }],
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
      { seq: 0, type: "paste_blocked", clientTs: "2027-03-01T12:00:00.000Z", meta: { chars: 40 } },
    ]);
  });

  // Catches: a dropped connection or a rate limit losing events for good, or a refusal that
  // will never change (the contest ended) being retried forever.
  it.each([
    { name: "a network failure", error: new ApiError(0, "NETWORK", "offline"), resent: true },
    { name: "a rate limit", error: new ApiError(429, "RATE_LIMITED", "slow down"), resent: true },
    { name: "a restarting API", error: new ApiError(503, "INTERNAL", "down"), resent: true },
    { name: "a server error", error: new ApiError(500, "INTERNAL", "oops"), resent: true },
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

  // Catches: an outage turning the log around (each failed batch put back in front of the
  // others), or a resend the API cannot recognise as the same events.
  it("resends failed batches in their first order, under the same session", async () => {
    let fail = true;
    let time = NOW;
    const { send, calls } = recorder(async () => {
      if (fail) throw new ApiError(0, "NETWORK", "offline");
      return {};
    });
    const log = createIntegrityLog(send, () => time);
    for (let i = 0; i < MAX_INTEGRITY_EVENTS_PER_BATCH + 10; i++) log.record("window_blur");
    log.flush();
    await settle();
    log.record("window_focus");
    fail = false;
    time = new Date(NOW.getTime() + 60_000);

    log.flush();

    const resent = calls.slice(2);
    expect(resent.flatMap((c) => c.events.map((e) => e.seq))).toEqual(
      Array.from({ length: MAX_INTEGRITY_EVENTS_PER_BATCH + 11 }, (_, i) => i),
    );
    expect(new Set(calls.map((c) => c.sessionId)).size).toBe(1);
    expect(resent[0]!.sentAt).toBe("2027-03-01T12:01:00.000Z");
    expect(resent[0]!.events[0]!.clientTs).toBe("2027-03-01T12:00:00.000Z");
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
