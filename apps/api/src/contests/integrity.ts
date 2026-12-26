// Integrity events for rated contests: the request body's rules, and their storage. There is no
// route that reads them back; moderators get a review view in phase D3, built on
// listIntegrityEvents.
import {
  INTEGRITY_EVENT_TYPES,
  MAX_INTEGRITY_EVENTS_PER_BATCH,
  type IntegrityEventBatchDto,
  type IntegrityEventInput,
  type IntegrityEventMeta,
  type IntegrityEventType,
} from "@tensordojo/shared";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { contestIntegrityEvent, contestRegistration } from "../db/schema/index.js";
import type { RateLimit } from "../execution/rate-limit.js";

/** Room for a full batch with the largest meta each; anything larger is not read. */
export const MAX_INTEGRITY_BODY_BYTES = 64 * 1024;

/**
 * The client flushes every 10 s and whenever the tab is hidden, so a contestant switching tabs
 * all the time still stays well under this; it only stops a script flooding the table.
 */
export const DEFAULT_INTEGRITY_EVENT_LIMIT: RateLimit = { max: 30, windowMs: 60_000 };

/**
 * Events kept per entrant and contest. Far above what honest use produces; it bounds what one
 * account can write. One `capped` marker then says that later events were not kept.
 */
export const MAX_STORED_EVENTS_PER_ENTRANT = 2_000;

const MAX_INT = 2_147_483_647;
const count = z.int().nonnegative().max(MAX_INT);

/** A client clock may be wrong, but a year Postgres or Date cannot hold is not a time. */
const clientTime = z.iso
  .datetime({ offset: true })
  .refine((value) => /^[12]\d{3}-/.test(value), { message: "must be a plausible date" });

const awayMeta = z.strictObject({ awayMs: count }).optional();

/** What each event type may carry, and nothing else: no free text can reach the log. */
const META_SCHEMAS = {
  fullscreen_enter: z.undefined(),
  fullscreen_exit: z.undefined(),
  fullscreen_unavailable: z.strictObject({ reason: z.enum(["unsupported", "refused"]) }),
  visibility_hidden: z.undefined(),
  visibility_visible: awayMeta,
  window_blur: z.undefined(),
  window_focus: awayMeta,
  paste_blocked: z.strictObject({ chars: count, fromProblem: z.literal(true).optional() }),
  drop_blocked: z.strictObject({ files: count, fromProblem: z.literal(true).optional() }),
  page_left: z.undefined(),
  contest_left: z.undefined(),
} satisfies Record<IntegrityEventType, z.ZodType<IntegrityEventMeta | undefined>>;

const eventSchema = z
  .object({
    seq: count,
    type: z.enum(INTEGRITY_EVENT_TYPES),
    clientTs: clientTime,
    meta: z.unknown().optional(),
  })
  .transform((event, ctx): IntegrityEventInput => {
    const meta = META_SCHEMAS[event.type].safeParse(event.meta);
    if (meta.success) return { ...event, meta: meta.data };
    for (const issue of meta.error.issues) {
      ctx.addIssue({ code: "custom", path: ["meta", ...issue.path], message: issue.message });
    }
    return z.NEVER;
  });

export const integrityBatchSchema = z.object({
  sessionId: z.uuid(),
  userId: z.string().min(1).max(200),
  sentAt: clientTime,
  events: z.array(eventSchema).min(1).max(MAX_INTEGRITY_EVENTS_PER_BATCH),
});

interface BatchContext {
  contestId: string;
  userId: string;
  startsAt: Date;
  /** When the API received the batch. */
  serverTs: Date;
}

/**
 * Stores a batch for one entrant and returns how many events were new.
 *
 * The time of an event is the receipt time minus how long the client held it (`sentAt -
 * clientTs`, both from the client's clock, so a wrong clock cancels out). Events queued during
 * an outage thus keep their real times. The estimate never leaves the contest's start and the
 * receipt time.
 */
export async function insertIntegrityEvents(
  db: Db,
  { contestId, userId, startsAt, serverTs }: BatchContext,
  { sessionId, sentAt, events }: Pick<IntegrityEventBatchDto, "sessionId" | "sentAt" | "events">,
): Promise<number> {
  const occurredAt = (clientTs: string) => {
    const heldMs = Math.max(0, Date.parse(sentAt) - Date.parse(clientTs));
    return new Date(Math.max(startsAt.getTime(), serverTs.getTime() - heldMs));
  };
  const toRow = (event: IntegrityEventInput) => ({
    contestId,
    userId,
    sessionId,
    seq: event.seq,
    type: event.type,
    occurredAt: occurredAt(event.clientTs),
    clientTs: new Date(event.clientTs),
    serverTs,
    meta: event.meta ?? null,
  });

  return db.transaction(async (tx) => {
    // One batch per entrant at a time, or two at once could both pass the cap.
    await tx
      .select({ userId: contestRegistration.userId })
      .from(contestRegistration)
      .where(
        and(eq(contestRegistration.contestId, contestId), eq(contestRegistration.userId, userId)),
      )
      .for("update");
    const stored = await tx.$count(
      contestIntegrityEvent,
      and(eq(contestIntegrityEvent.contestId, contestId), eq(contestIntegrityEvent.userId, userId)),
    );
    // The marker is the one row past the cap.
    if (stored > MAX_STORED_EVENTS_PER_ENTRANT) return 0;
    // A resent event takes no room; it must not push a new one past the cap.
    const already = await tx
      .select({ seq: contestIntegrityEvent.seq })
      .from(contestIntegrityEvent)
      .where(
        and(
          eq(contestIntegrityEvent.contestId, contestId),
          eq(contestIntegrityEvent.userId, userId),
          eq(contestIntegrityEvent.sessionId, sessionId),
          inArray(
            contestIntegrityEvent.seq,
            events.map((event) => event.seq),
          ),
        ),
      );
    const storedSeqs = new Set(already.map((row) => row.seq));
    const fresh = events.filter((event) => !storedSeqs.has(event.seq));
    const kept = fresh.slice(0, MAX_STORED_EVENTS_PER_ENTRANT - stored);
    const firstDropped = fresh[kept.length];
    const inserted =
      kept.length === 0
        ? []
        : await tx
            .insert(contestIntegrityEvent)
            .values(kept.map(toRow))
            .onConflictDoNothing()
            .returning({ id: contestIntegrityEvent.id });
    if (firstDropped) {
      await tx
        .insert(contestIntegrityEvent)
        .values({ ...toRow(firstDropped), type: "capped", meta: null })
        .onConflictDoNothing();
    }
    return inserted.length;
  });
}

export interface IntegrityEventRow {
  sessionId: string;
  seq: number;
  type: IntegrityEventType | "capped";
  occurredAt: Date;
  clientTs: Date;
  serverTs: Date;
  meta: IntegrityEventMeta | null;
}

/**
 * One entrant's events in a contest: page sessions by when they began, each in the order its
 * events happened. For the moderators' review in phase D3; no route exposes it to users, the
 * entrant included.
 */
export async function listIntegrityEvents(
  db: Db,
  contestId: string,
  userId: string,
): Promise<IntegrityEventRow[]> {
  const e = contestIntegrityEvent;
  return db
    .select({
      sessionId: e.sessionId,
      seq: e.seq,
      type: e.type,
      occurredAt: e.occurredAt,
      clientTs: e.clientTs,
      serverTs: e.serverTs,
      meta: e.meta,
    })
    .from(e)
    .where(and(eq(e.contestId, contestId), eq(e.userId, userId)))
    .orderBy(
      sql`min(${e.occurredAt}) over (partition by ${e.sessionId})`,
      asc(e.sessionId),
      asc(e.seq),
    );
}
