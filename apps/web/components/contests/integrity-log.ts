import {
  MAX_INTEGRITY_EVENTS_PER_BATCH,
  type IntegrityEventBatchDto,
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
  batch: IntegrityEventBatchDto,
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

/** No answer, a request to slow down, or a gateway without a working API behind it. */
const RETRYABLE_STATUSES = new Set([0, 429, 502, 503, 504]);

/** Worth sending again later. The API stores an event it already has only once. */
const retryable = (error: unknown) =>
  error instanceof ApiError && RETRYABLE_STATUSES.has(error.status);

/**
 * Queues integrity events and sends them in batches. Sending is best effort: an event the API
 * refuses (the contest ended, say) is dropped, one that could not be delivered is queued again.
 */
export function createIntegrityLog(send: SendEvents, now: () => Date = () => new Date()) {
  // In the order the events happened, resent ones included.
  const queue: IntegrityEventInput[] = [];
  // Made with the first batch: most contest views never log anything.
  let sessionId: string | null = null;
  let nextSeq = 0;

  const log: IntegrityLog = {
    record(type, meta) {
      if (queue.length >= MAX_QUEUED_EVENTS) return;
      queue.push({
        seq: nextSeq++,
        type,
        clientTs: now().toISOString(),
        ...(meta ? { meta } : {}),
      });
    },
    flush({ keepalive = false } = {}) {
      while (queue.length > 0) {
        const events = queue.splice(0, MAX_INTEGRITY_EVENTS_PER_BATCH);
        sessionId ??= crypto.randomUUID();
        send({ sessionId, sentAt: now().toISOString(), events }, { keepalive }).catch(
          (error: unknown) => {
            if (!retryable(error)) return;
            queue.push(...events);
            queue.sort((a, b) => a.seq - b.seq);
            queue.splice(MAX_QUEUED_EVENTS);
          },
        );
      }
    },
  };
  return log;
}
