// Integrity events for rated contests: the request body's rules, and their storage. There is no
// route that reads them back; moderators get a review view in phase D3, built on
// listIntegrityEvents.
import {
  INTEGRITY_EVENT_TYPES,
  MAX_INTEGRITY_EVENTS_PER_BATCH,
  type IntegrityEventInput,
  type IntegrityEventMeta,
  type IntegrityEventType,
} from "@tensordojo/shared";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { contestIntegrityEvent } from "../db/schema/index.js";
import type { RateLimit } from "../execution/rate-limit.js";

const MAX_META_KEYS = 4;
const MAX_META_KEY_LENGTH = 32;
const MAX_META_STRING_LENGTH = 64;
/** Room for a full batch with the largest meta each; anything larger is not read. */
export const MAX_INTEGRITY_BODY_BYTES = 64 * 1024;

/**
 * The client flushes every 10 s and whenever the tab is hidden, so a contestant switching tabs
 * all the time still stays well under this; it only stops a script flooding the table.
 */
export const DEFAULT_INTEGRITY_EVENT_LIMIT: RateLimit = { max: 30, windowMs: 60_000 };

const metaSchema = z
  .record(
    z
      .string()
      .regex(/^[a-z_]+$/)
      .max(MAX_META_KEY_LENGTH),
    z.union([z.string().max(MAX_META_STRING_LENGTH), z.number().finite(), z.boolean()]),
  )
  .refine((meta) => Object.keys(meta).length <= MAX_META_KEYS, {
    message: `must have at most ${MAX_META_KEYS} keys`,
  });

export const integrityBatchSchema = z.object({
  events: z
    .array(
      z.object({
        type: z.enum(INTEGRITY_EVENT_TYPES),
        clientTs: z.iso.datetime({ offset: true }),
        meta: metaSchema.optional(),
      }),
    )
    .min(1)
    .max(MAX_INTEGRITY_EVENTS_PER_BATCH),
});

/** Stores a batch for one entrant, every event stamped with the same server receipt time. */
export async function insertIntegrityEvents(
  db: Db,
  { contestId, userId, serverTs }: { contestId: string; userId: string; serverTs: Date },
  events: IntegrityEventInput[],
): Promise<void> {
  await db.insert(contestIntegrityEvent).values(
    events.map((e) => ({
      contestId,
      userId,
      type: e.type,
      clientTs: new Date(e.clientTs),
      serverTs,
      meta: e.meta ?? null,
    })),
  );
}

export interface IntegrityEventRow {
  type: IntegrityEventType;
  clientTs: Date;
  serverTs: Date;
  meta: IntegrityEventMeta | null;
}

/**
 * One entrant's events in a contest, in the order the server received them. For the
 * moderators' review in phase D3; no route exposes it to users, the entrant included.
 */
export async function listIntegrityEvents(
  db: Db,
  contestId: string,
  userId: string,
): Promise<IntegrityEventRow[]> {
  return db
    .select({
      type: contestIntegrityEvent.type,
      clientTs: contestIntegrityEvent.clientTs,
      serverTs: contestIntegrityEvent.serverTs,
      meta: contestIntegrityEvent.meta,
    })
    .from(contestIntegrityEvent)
    .where(
      and(eq(contestIntegrityEvent.contestId, contestId), eq(contestIntegrityEvent.userId, userId)),
    )
    .orderBy(asc(contestIntegrityEvent.serverTs), asc(contestIntegrityEvent.clientTs));
}
