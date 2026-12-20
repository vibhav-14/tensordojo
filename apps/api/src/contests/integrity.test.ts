import {
  MAX_INTEGRITY_EVENTS_PER_BATCH,
  type IntegrityEventInput,
  type IntegrityEventsStoredDto,
} from "@tensordojo/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createAuth } from "../auth/auth.js";
import { authClient, TEST_ENV } from "../auth/testing.js";
import { contest, contestRegistration, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import type { RateLimit } from "../execution/rate-limit.js";
import { listIntegrityEvents } from "./integrity.js";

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
  type: "fullscreen_exit",
  clientTs: "2027-05-01T11:59:58.000Z",
  ...overrides,
});

const send = (slug: string, body: unknown, cookie?: string, c = client) =>
  c.post(`/api/contests/${slug}/integrity-events`, body, { cookie });

describe("POST /api/contests/:slug/integrity-events", () => {
  // Catches: the log losing events, or trusting the browser's clock over the server's: a
  // contestant could otherwise backdate an exit to before the contest or hide its time.
  it("stores a registered entrant's batch with the server's receipt time", async () => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    const events = [
      event({ type: "fullscreen_exit", clientTs: "2001-01-01T00:00:00.000Z" }),
      event({ type: "paste_blocked", meta: { chars: 120 } }),
    ];

    const res = await send(slug, { events }, user.cookie);

    expect(res.status, await res.clone().text()).toBe(200);
    expect(((await res.json()) as { data: IntegrityEventsStoredDto }).data).toEqual({ stored: 2 });
    const stored = await listIntegrityEvents(db, id, user.id);
    expect(stored).toEqual([
      {
        type: "fullscreen_exit",
        clientTs: new Date("2001-01-01T00:00:00.000Z"),
        serverTs: T0,
        meta: null,
      },
      {
        type: "paste_blocked",
        clientTs: new Date("2027-05-01T11:59:58.000Z"),
        serverTs: T0,
        meta: { chars: 120 },
      },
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
  ] as const)("refuses $name", async ({ setup, expected }) => {
    const window =
      setup === "upcoming" ? { start: 5 } : setup === "ended" ? { start: -60, end: -1 } : {};
    const { slug, id } = await insertContest({ ...window, rated: setup !== "unrated" });
    const cookie =
      setup === "anonymous"
        ? undefined
        : setup === "unregistered"
          ? (await newUser()).cookie
          : (await registered(id)).cookie;

    const res = await send(
      setup === "missing" ? "no-such-contest" : slug,
      { events: [event()] },
      cookie,
    );

    expect(res.status, await res.clone().text()).toBe(expected);
  });

  // Catches: unbounded batches, made-up event types or oversized meta filling the table.
  it.each([
    { name: "an empty batch", body: { events: [] } },
    {
      name: "a batch over the limit",
      body: { events: Array.from({ length: MAX_INTEGRITY_EVENTS_PER_BATCH + 1 }, () => event()) },
    },
    { name: "an unknown event type", body: { events: [{ ...event(), type: "devtools_open" }] } },
    { name: "a client time that is not a time", body: { events: [event({ clientTs: "soon" })] } },
    {
      name: "a meta string that is too long",
      body: { events: [event({ meta: { note: "x".repeat(65) } })] },
    },
    {
      name: "meta with too many keys",
      body: { events: [event({ meta: { a: 1, b: 2, c: 3, d: 4, e: 5 } })] },
    },
    {
      name: "nested meta",
      body: { events: [{ ...event(), meta: { nested: { deep: true } } }] },
    },
    { name: "a body that is not JSON", body: "{not json" },
  ])("rejects $name and stores nothing", async ({ body }) => {
    const { slug, id } = await insertContest();
    const user = await registered(id);

    const res = await send(slug, body, user.cookie);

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
      JSON.stringify({ events: [event()] }),
      { cookie: user.cookie, headers: { "content-type": "text/plain" } },
    );

    expect(res.status).toBe(415);
    expect(await listIntegrityEvents(db, id, user.id)).toEqual([]);
  });

  it("accepts a full batch", async () => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    const events = Array.from({ length: MAX_INTEGRITY_EVENTS_PER_BATCH }, () => event());

    const res = await send(slug, { events }, user.cookie);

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
      statuses.push((await send(slug, { events: [event()] }, first.cookie, limited)).status);
    }
    const other = await send(slug, { events: [event()] }, second.cookie, limited);

    expect(statuses).toEqual([200, 200, 429]);
    expect(other.status).toBe(200);
  });

  // Catches: a read route appearing, which would let anyone (the entrant included) see what
  // was logged and tune their behaviour to it.
  it.each(["GET", "PUT", "PATCH", "DELETE"])("has no %s route", async (method) => {
    const { slug, id } = await insertContest();
    const user = await registered(id);
    await send(slug, { events: [event()] }, user.cookie);

    const res = await buildApp().request(`/api/contests/${slug}/integrity-events`, {
      method,
      headers: { cookie: user.cookie },
    });

    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("fullscreen_exit");
  });
});

describe("listIntegrityEvents", () => {
  // Catches: the review view (D3) mixing up entrants or contests, or showing events out of
  // the order the server received them.
  it("lists one entrant's events in one contest, in receipt order", async () => {
    const contestA = await insertContest();
    const contestB = await insertContest();
    const ada = await registered(contestA.id);
    const bob = await registered(contestA.id);
    await db
      .insert(contestRegistration)
      .values({ contestId: contestB.id, userId: ada.id, registeredAt: T0 });

    now = at(2);
    await send(contestA.slug, { events: [event({ type: "window_focus" })] }, ada.cookie);
    now = at(1);
    await send(contestA.slug, { events: [event({ type: "window_blur" })] }, ada.cookie);
    await send(contestA.slug, { events: [event({ type: "drop_blocked" })] }, bob.cookie);
    await send(contestB.slug, { events: [event({ type: "paste_blocked" })] }, ada.cookie);

    const events = await listIntegrityEvents(db, contestA.id, ada.id);

    expect(events.map((e) => [e.type, e.serverTs])).toEqual([
      ["window_blur", at(1)],
      ["window_focus", at(2)],
    ]);
  });
});
