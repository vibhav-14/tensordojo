import {
  MAX_INTEGRITY_EVENTS_PER_BATCH,
  type IntegrityEventInput,
  type IntegrityEventMeta,
  type IntegrityEventType,
} from "@tensordojo/shared";
import { ApiError } from "@/lib/api";

/** How often a monitored contest view sends what it logged. */
export const FLUSH_EVERY_MS = 10_000;
/** Events kept while the API cannot be reached; past this, new ones are dropped. */
export const MAX_QUEUED_EVENTS = 500;

export type SendEvents = (
  events: IntegrityEventInput[],
  options: { keepalive: boolean },
) => Promise<unknown>;

export interface IntegrityLog {
  record(type: IntegrityEventType, meta?: IntegrityEventMeta): void;
  /**
   * Sends everything queued, in batches the API accepts. `keepalive` lets the request outlive
   * the page, for a tab being hidden or closed.
   */
  flush(options?: { keepalive?: boolean }): void;
}

/** Worth sending again later: the request never arrived, or the API asked us to slow down. */
const retryable = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || error.status === 429);

/**
 * Queues integrity events and sends them in batches. Sending is best effort: an event the API
 * refuses (the contest ended, say) is dropped, one that could not be delivered is queued again.
 */
export function createIntegrityLog(send: SendEvents, now: () => Date = () => new Date()) {
  const queue: IntegrityEventInput[] = [];

  const log: IntegrityLog = {
    record(type, meta) {
      if (queue.length >= MAX_QUEUED_EVENTS) return;
      queue.push({ type, clientTs: now().toISOString(), ...(meta ? { meta } : {}) });
    },
    flush({ keepalive = false } = {}) {
      while (queue.length > 0) {
        const batch = queue.splice(0, MAX_INTEGRITY_EVENTS_PER_BATCH);
        send(batch, { keepalive }).catch((error: unknown) => {
          if (!retryable(error)) return;
          queue.unshift(...batch.slice(0, MAX_QUEUED_EVENTS - queue.length));
        });
      }
    },
  };
  return log;
}
