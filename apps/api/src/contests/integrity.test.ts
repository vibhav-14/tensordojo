import { randomUUID } from "node:crypto";
import {
  MAX_INTEGRITY_EVENTS_PER_BATCH,
  type IntegrityEventBatchDto,
  type IntegrityEventInput,
  type IntegrityEventsStoredDto,
} from "@tensordojo/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createAuth } from "../auth/auth.js";
import { authClient, TEST_ENV } from "../auth/testing.js";
import { contest, contestIntegrityEvent, contestRegistration, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import type { RateLimit } from "../execution/rate-limit.js";
import { listIntegrityEvents, MAX_STORED_EVENTS_PER_ENTRANT } from "./integrity.js";

const SETUP_TIMEOUT_MS = 60_000;
const MINUTE_MS = 60_000;
const T0 = new Date("2027-05-01T12:00:00Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * MINUTE_MS);
const GENEROUS_LIMIT: RateLimit = { max: 1000, windowMs: MINUTE_MS };

let t: TestDb;
let db: Db;
let now = T0;

function buildApp(integrityEventLimit = GENEROUS_LIMIT) {
  const auth = createAuth({ db, env: TEST_ENV });
  return createApp(
    { webOrigin: TEST_ENV.WEB_ORIGIN, exposeErrorDetails: true },
    { db, auth, clock: () => now, integrityEventLimit },
  );
}

let client: ReturnType<typeof authClient>;

beforeAll(async () => {
  t = await createTestDb();
  db = t.db;
  client = authClient(buildApp());
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t.close();
});

beforeEach(() => {
  now = T0;
});

let contestCounter = 0;

/** A contest with no problems (events do not need any) running from `start` to `end` minutes. */
async function insertContest({ rated = true, start = -10, end = 60 } = {}) {
  contestCounter += 1;
  const slug = `integrity-contest-${contestCounter}`;
  const [row] = await db
    .insert(contest)
    .values({
      slug,
      title: `Integrity Contest ${contestCounter}`,
      summary: "A test contest.",
      startsAt: at(start),
      endsAt: at(end),
      format: "icpc",
      rated,
      contentHash: "test",
    })
    .returning({ id: contest.id });
  return { slug, id: row!.id };
}

async function newUser(c = client) {
  const { cookie } = await c.signUp();
  const me = (await (await c.get("/api/me", cookie)).json()) as { data: { id: string } };
  return { cookie, id: me.data.id };
}

async function registered(contestId: string, c = client) {
  const user = await newUser(c);
  await db.insert(contestRegistration).values({ contestId, userId: user.id, registeredAt: T0 });
  return user;
}

const event = (overrides: Partial<IntegrityEventInput> = {}): IntegrityEventInput => ({
  seq: 0,
  type: "fullscreen_exit",
  clientTs: "2027-05-01T11:59:58.000Z",
  ...overrides,
});

/** A batch sent at T0 by the client's clock, from a session of its own unless given one. */
const batch = (events: unknown[], overrides: Partial<IntegrityEventBatchDto> = {}) => ({
  sessionId: randomUUID(),
  sentAt: T0.toISOString(),
  ...overrides,
  events,
});

type Sender = { cookie: string; id: string };

/** Posts `body` as `user`, naming them as the monitored account unless the body names one. */
const send = (slug: string, body: unknown, user?: Sender, c = client) =>
  c.post(
    `/api/contests/${slug}/integrity-events`,
    typeof body === "object" ? { userId: user?.id ?? "nobody", ...body } : body,
    { cookie: user?.cookie },
  );

describe("POST /api/contests/:slug/integrity-events", () => {
  // Catches: the log losing events or what they carry, or trusting the browser's clock: this
  // one runs an hour fast, which must cancel out.
  it("stores a registered entrant's batch with times on the server's clock", async () => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    const body = batch(
      [
        event({ seq: 0, clientTs: "2027-05-01T12:59:55.000Z" }),
        event({
          seq: 1,
          type: "paste_blocked",
          clientTs: "2027-05-01T12:59:59.000Z",
          meta: { chars: 120, fromProblem: true },
        }),
      ],
      { sentAt: "2027-05-01T13:00:00.000Z" },
    );

    const res = await send(slug, body, user);

    expect(res.status, await res.clone().text()).toBe(200);
    expect(((await res.json()) as { data: IntegrityEventsStoredDto }).data).toEqual({ stored: 2 });
    expect(await listIntegrityEvents(db, id, user.id)).toEqual([
      {
        sessionId: body.sessionId,
        seq: 0,
        type: "fullscreen_exit",
        occurredAt: new Date("2027-05-01T11:59:55.000Z"),
        clientTs: new Date("2027-05-01T12:59:55.000Z"),
        serverTs: T0,
        meta: null,
      },
      {
        sessionId: body.sessionId,
        seq: 1,
        type: "paste_blocked",
        occurredAt: new Date("2027-05-01T11:59:59.000Z"),
        clientTs: new Date("2027-05-01T12:59:59.000Z"),
        serverTs: T0,
        meta: { chars: 120, fromProblem: true },
      },
    ]);
  });

  // Catches: everything queued during an outage getting the time of the reconnect, and an
  // estimate outside the contest from a clock that jumped.
  it.each([
    { name: "held for eight minutes", clientTs: "2027-05-01T11:52:00Z", expected: at(-8) },
    { name: "from before the start", clientTs: "2001-01-01T00:00:00Z", expected: at(-10) },
    { name: "from after it was sent", clientTs: "2030-01-01T00:00:00Z", expected: T0 },
  ])("estimates the time of an event $name", async ({ clientTs, expected }) => {
    const { slug, id } = await insertContest();
    const user = await registered(id);

    await send(slug, batch([event({ clientTs })]), user);

    const [stored] = await listIntegrityEvents(db, id, user.id);
    expect(stored!.occurredAt).toEqual(expected);
  });

  // Catches: a tab still open from one entrant writing into the log of whoever signed in since.
  it("refuses a batch about another account", async () => {
    const { slug, id } = await insertContest();
    const ada = await registered(id);
    const bob = await registered(id);

    const res = await send(slug, { ...batch([event()]), userId: ada.id }, bob);

    expect(res.status).toBe(409);
    expect(await listIntegrityEvents(db, id, ada.id)).toEqual([]);
    expect(await listIntegrityEvents(db, id, bob.id)).toEqual([]);
  });

  // Catches: a batch resent after a lost response turning one fullscreen exit into two.
  it("stores a batch that arrives twice once", async () => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    const body = batch([event({ seq: 0 }), event({ seq: 1 })]);

    await send(slug, body, user);
    const again = await send(slug, { ...body, sentAt: at(1).toISOString() }, user);

    expect(again.status).toBe(200);
    expect(((await again.json()) as { data: IntegrityEventsStoredDto }).data.stored).toBe(0);
    expect(await listIntegrityEvents(db, id, user.id)).toHaveLength(2);
  });

  // Catches: one account filling the table for hours, or a reviewer not being told that the
  // log stops early. Another entrant's log must not be affected.
  it("keeps a capped number of events per entrant, and says so once", async () => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    const other = await registered(id);
    const sessionId = randomUUID();
    await db.insert(contestIntegrityEvent).values(
      Array.from({ length: MAX_STORED_EVENTS_PER_ENTRANT - 1 }, (_, seq) => ({
        contestId: id,
        userId: user.id,
        sessionId,
        seq,
        type: "window_blur" as const,
        occurredAt: T0,
        clientTs: T0,
        serverTs: T0,
      })),
    );
    const last = MAX_STORED_EVENTS_PER_ENTRANT - 1;
    const next = (from: number) =>
      batch(
        [0, 1, 2].map((i) => event({ seq: from + i })),
        { sessionId },
      );

    const first = await send(slug, next(last), user);
    const second = await send(slug, next(last + 3), user);
    await send(slug, batch([event()]), other);

    expect(((await first.json()) as { data: IntegrityEventsStoredDto }).data.stored).toBe(1);
    expect(second.status).toBe(200);
    expect(((await second.json()) as { data: IntegrityEventsStoredDto }).data.stored).toBe(0);
    const stored = await listIntegrityEvents(db, id, user.id);
    expect(stored).toHaveLength(MAX_STORED_EVENTS_PER_ENTRANT + 1);
    expect(stored.slice(-2).map((e) => e.type)).toEqual(["fullscreen_exit", "capped"]);
    expect(await listIntegrityEvents(db, id, other.id)).toHaveLength(1);
  });

  // Catches: events the API already has using up the last places, so that new ones vanish with
  // nothing to say so.
  it("does not count resent events towards the cap", async () => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    const sessionId = randomUUID();
    await db.insert(contestIntegrityEvent).values(
      Array.from({ length: MAX_STORED_EVENTS_PER_ENTRANT - 2 }, (_, seq) => ({
        contestId: id,
        userId: user.id,
        sessionId,
        seq,
        type: "window_blur" as const,
        occurredAt: T0,
        clientTs: T0,
        serverTs: T0,
      })),
    );
    const from = MAX_STORED_EVENTS_PER_ENTRANT - 5;
    const mixed = batch(
      [0, 1, 2, 3, 4, 5].map((i) => event({ seq: from + i })),
      { sessionId },
    );

    const res = await send(slug, mixed, user);

    expect(((await res.json()) as { data: IntegrityEventsStoredDto }).data.stored).toBe(2);
    const stored = await listIntegrityEvents(db, id, user.id);
    expect(stored.slice(-3).map((e) => e.type)).toEqual([
      "fullscreen_exit",
      "fullscreen_exit",
      "capped",
    ]);
  });

  // Catches: anyone but a registered entrant of a running, rated contest adding to the log,
  // and unrated contests being monitored although the page promises they are not.
  it.each([
    { name: "a visitor", setup: "anonymous", expected: 401 },
    { name: "an unregistered user", setup: "unregistered", expected: 403 },
    { name: "an entrant before the start", setup: "upcoming", expected: 409 },
    { name: "an entrant after the end", setup: "ended", expected: 409 },
    { name: "an entrant of an unrated contest", setup: "unrated", expected: 409 },
    { name: "a contest that does not exist", setup: "missing", expected: 404 },
  ] as const)("refuses $name and stores nothing", async ({ setup, expected }) => {
    const window =
      setup === "upcoming" ? { start: 5 } : setup === "ended" ? { start: -60, end: -1 } : {};
    const { slug, id } = await insertContest({ ...window, rated: setup !== "unrated" });
    const user = await (setup === "unregistered" ? newUser() : registered(id));

    const res = await send(
      setup === "missing" ? "no-such-contest" : slug,
      batch([event()]),
      setup === "anonymous" ? undefined : user,
    );

    expect(res.status, await res.clone().text()).toBe(expected);
    expect(await db.$count(contestIntegrityEvent, eq(contestIntegrityEvent.contestId, id))).toBe(0);
  });

  // Catches: an off-by-one at the edges of the window, which is [start, end).
  it.each([
    { name: "the exact start", minutes: -10, expected: 200 },
    { name: "the exact end", minutes: 60, expected: 409 },
  ])("answers $expected at $name", async ({ minutes, expected }) => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    now = at(minutes);

    const res = await send(slug, batch([event()]), user);

    expect(res.status, await res.clone().text()).toBe(expected);
    expect(await listIntegrityEvents(db, id, user.id)).toHaveLength(expected === 200 ? 1 : 0);
  });

  // Catches: unbounded batches, made-up types, and meta that could carry pasted text or a
  // value Postgres cannot store (a NUL character made the request fail with a 500).
  it.each([
    { name: "an empty batch", body: batch([]) },
    {
      name: "a batch over the limit",
      body: batch(
        Array.from({ length: MAX_INTEGRITY_EVENTS_PER_BATCH + 1 }, (_, seq) => event({ seq })),
      ),
    },
    { name: "an unknown event type", body: batch([{ ...event(), type: "devtools_open" }]) },
    { name: "the server's own marker", body: batch([{ ...event(), type: "capped" }]) },
    { name: "a client time that is not a time", body: batch([event({ clientTs: "soon" })]) },
    {
      name: "a client time no database can hold",
      body: batch([event({ clientTs: "0000-01-01T00:00:00Z" })]),
    },
    { name: "a batch without a session", body: { sentAt: T0.toISOString(), events: [event()] } },
    { name: "a negative sequence number", body: batch([event({ seq: -1 })]) },
    ...[
      { name: "text in a paste's meta", type: "paste_blocked", meta: { chars: 1, text: "x = 1" } },
      { name: "a paste without a length", type: "paste_blocked", meta: undefined },
      { name: "a negative length", type: "paste_blocked", meta: { chars: -1 } },
      { name: "a fractional file count", type: "drop_blocked", meta: { files: 0.5 } },
      { name: "a made-up reason", type: "fullscreen_unavailable", meta: { reason: "a\u0000b" } },
      { name: "a negative time away", type: "window_focus", meta: { awayMs: -5 } },
      { name: "meta on a type that has none", type: "fullscreen_exit", meta: { chars: 1 } },
    ].map(({ name, type, meta }) => ({ name, body: batch([{ ...event(), type, meta }]) })),
    { name: "a body that is not JSON", body: "{not json" },
  ])("rejects $name and stores nothing", async ({ body }) => {
    const { slug, id } = await insertContest();
    const user = await registered(id);

    const res = await send(slug, body, user);

    expect(res.status, await res.clone().text()).toBe(400);
    expect(await listIntegrityEvents(db, id, user.id)).toEqual([]);
  });

  // Catches: a plain cross-site form or beacon (which skips the CORS preflight) writing to a
  // signed-in entrant's log.
  it("refuses a body not sent as JSON", async () => {
    const { slug, id } = await insertContest();
    const user = await registered(id);

    const res = await client.post(
      `/api/contests/${slug}/integrity-events`,
      JSON.stringify({ userId: user.id, ...batch([event()]) }),
      { cookie: user.cookie, headers: { "content-type": "text/plain" } },
    );

    expect(res.status).toBe(415);
    expect(await listIntegrityEvents(db, id, user.id)).toEqual([]);
  });

  it("accepts a full batch", async () => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    const events = Array.from({ length: MAX_INTEGRITY_EVENTS_PER_BATCH }, (_, seq) =>
      event({ seq }),
    );

    const res = await send(slug, batch(events), user);

    expect(res.status, await res.clone().text()).toBe(200);
    expect(await listIntegrityEvents(db, id, user.id)).toHaveLength(MAX_INTEGRITY_EVENTS_PER_BATCH);
  });

  // Catches: one user flooding the table, or the limit being shared so one user locks out
  // another.
  it("rate-limits batches per user", async () => {
    const limited = authClient(buildApp({ max: 2, windowMs: MINUTE_MS }));
    const { slug, id } = await insertContest();
    const first = await registered(id, limited);
    const second = await registered(id, limited);

    const statuses = [];
    for (let i = 0; i < 3; i++) {
      statuses.push((await send(slug, batch([event()]), first, limited)).status);
    }
    const other = await send(slug, batch([event()]), second, limited);

    expect(statuses).toEqual([200, 200, 429]);
    expect(other.status).toBe(200);
  });

  // Catches: a read route appearing, which would let anyone (the entrant included) see what
  // was logged and tune their behaviour to it.
  it.each(["GET", "PUT", "PATCH", "DELETE"])("has no %s route", async (method) => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    await send(slug, batch([event()]), user);

    const res = await buildApp().request(`/api/contests/${slug}/integrity-events`, {
      method,
      headers: { cookie: user.cookie },
    });

    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("fullscreen_exit");
  });
});

describe("listIntegrityEvents", () => {
  // Catches: the review view (D3) mixing up entrants or contests, or a retried batch that
  // arrives late (or a reload's new session) putting events out of order.
  it("lists one entrant's events in one contest, by session and sequence", async () => {
    const contestA = await insertContest();
    const contestB = await insertContest();
    const ada = await registered(contestA.id);
    const bob = await registered(contestA.id);
    await db
      .insert(contestRegistration)
      .values({ contestId: contestB.id, userId: ada.id, registeredAt: T0 });
    const session = { sessionId: "ffffffff-ffff-4fff-8fff-ffffffffffff" };
    const reloaded = { sessionId: "00000000-0000-4000-8000-000000000000" };
    const atT0 = T0.toISOString();
    const focus = event({ seq: 1, type: "window_focus", clientTs: atT0, meta: { awayMs: 5 } });
    const blur = event({ seq: 0, type: "window_blur", clientTs: atT0 });

    await send(contestA.slug, batch([focus], session), ada);
    now = at(1);
    await send(contestA.slug, batch([blur], { ...session, sentAt: at(1).toISOString() }), ada);
    await send(contestA.slug, batch([event({ clientTs: atT0 })], reloaded), ada);
    await send(contestA.slug, batch([event({ type: "drop_blocked", meta: { files: 0 } })]), bob);
    await send(contestB.slug, batch([event({ type: "paste_blocked", meta: { chars: 1 } })]), ada);

    const events = await listIntegrityEvents(db, contestA.id, ada.id);

    expect(events.map((e) => [e.type, e.occurredAt])).toEqual([
      ["window_blur", T0],
      ["window_focus", T0],
      ["fullscreen_exit", at(1)],
    ]);
  });
});
