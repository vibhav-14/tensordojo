import type {
  NoteDto,
  ProblemOfTheDayDto,
  StarredProblemDto,
  StarStateDto,
} from "@tensordojo/shared";
import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuth } from "../auth/auth.js";
import { authClient, createAuthApp, TEST_ENV } from "../auth/testing.js";
import { problem, problemTag, solved, star, tag, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { systemClock, type AppEnv } from "../env.js";
import { sessionMiddleware } from "../middleware/session.js";
import { MAX_NOTE_BYTES } from "./note-content.js";
import { fnv1a32 } from "@tensordojo/shared";
import { MAX_STARS_LISTED } from "./queries.js";
import { engagementRouter, type EngagementDeps } from "./router.js";

// Creating the PGlite databases and signing users up can be slow while the suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

type Difficulty = "easy" | "medium" | "hard";
interface Fixture {
  slug: string;
  difficulty?: Difficulty;
  isPremium?: boolean;
  isArchived?: boolean;
}

/** Inserts problems with just the columns these routes read; returns their ids by slug. */
async function insertProblems(db: Db, fixtures: Fixture[]): Promise<Map<string, string>> {
  const rows = await db
    .insert(problem)
    .values(
      fixtures.map((f) => ({
        slug: f.slug,
        title: `Title of ${f.slug}`,
        difficulty: f.difficulty ?? "easy",
        statementMd: "Statement.",
        starterCode: "def f():\n    pass\n",
        referenceSolution: "def f():\n    return 1\n",
        functionMetadata: { name: "f", parameters: [], returns: { type: "int", description: "" } },
        rtol: 1e-6,
        atol: 1e-9,
        isPremium: f.isPremium ?? false,
        isArchived: f.isArchived ?? false,
        relatedSlugs: [],
        contentHash: f.slug,
      })),
    )
    .returning({ id: problem.id, slug: problem.slug });
  return new Map(rows.map((r) => [r.slug, r.id]));
}

/** Free and live: alpha, bravo, delta. charlie is premium, zulu archived. */
const FIXTURES: Fixture[] = [
  { slug: "alpha" },
  { slug: "bravo", difficulty: "medium" },
  { slug: "charlie", difficulty: "hard", isPremium: true },
  { slug: "delta" },
  { slug: "zulu", isArchived: true },
];
const POTD_CANDIDATES = ["alpha", "bravo", "delta"];

type App = ReturnType<typeof createAuthApp>;

interface Reply<T> {
  status: number;
  body: { status: string; data?: T; code?: string; message?: string };
  headers: Headers;
}

async function send<T>(
  app: Pick<App, "request">,
  method: string,
  path: string,
  { cookie, body }: { cookie?: string; body?: unknown } = {},
): Promise<Reply<T>> {
  const res = await app.request(path, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Reply<T>["body"], headers: res.headers };
}

/** `send` that expects a success envelope and returns its data. */
async function data<T>(
  app: Pick<App, "request">,
  method: string,
  path: string,
  options?: { cookie?: string; body?: unknown },
): Promise<T> {
  const reply = await send<T>(app, method, path, options);
  expect(reply.status, `${method} ${path}: ${JSON.stringify(reply.body)}`).toBe(200);
  return reply.body.data as T;
}

interface SignedIn {
  id: string;
  cookie: string;
}

async function signUp(app: App): Promise<SignedIn> {
  const { res, cookie } = await authClient(app).signUp();
  expect(res.status).toBe(200);
  const me = await data<{ id: string }>(app, "GET", "/api/me", { cookie });
  return { id: me.id, cookie };
}

/** The engagement routes alone, behind the real session middleware, with injected deps. */
function routerApp(db: Db, deps: EngagementDeps) {
  const auth = createAuth({ db, env: TEST_ENV });
  const app = new Hono<AppEnv>();
  app.use("/api/*", async (c, next) => {
    c.set("db", db);
    c.set("user", null);
    c.set("clock", systemClock);
    await next();
  });
  app.use("/api/*", sessionMiddleware(auth));
  app.route("/api", engagementRouter(deps));
  return app;
}

const doc = (...content: unknown[]) => ({ type: "doc", content });
const NOTE = doc(
  { type: "paragraph", content: [{ type: "text", text: "Use ", marks: [{ type: "bold" }] }] },
  {
    type: "bulletList",
    content: [
      {
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }],
      },
    ],
  },
);
const EMPTY_DOC = doc({ type: "paragraph" });

let t: TestDb;
let app: App;
let ids: Map<string, string>;
let ada: SignedIn;
let bob: SignedIn;

beforeAll(async () => {
  t = await createTestDb();
  ids = await insertProblems(t.db, FIXTURES);
  const [b, a] = await t.db
    .insert(tag)
    .values([
      { slug: "b-tag", name: "B" },
      { slug: "a-tag", name: "A" },
    ])
    .returning({ id: tag.id });
  await t.db.insert(problemTag).values([
    { problemId: ids.get("alpha")!, tagId: b!.id },
    { problemId: ids.get("alpha")!, tagId: a!.id },
  ]);
  app = createAuthApp(t.db);
  ada = await signUp(app);
  bob = await signUp(app);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t?.close();
});

describe("signed-out callers", () => {
  // Catches: a per-user route reachable without a session (it would 500 or leak data).
  it.each([
    ["PUT", "/api/problems/alpha/star"],
    ["DELETE", "/api/problems/alpha/star"],
    ["GET", "/api/problems/alpha/star"],
    ["GET", "/api/me/stars"],
    ["GET", "/api/problems/alpha/note"],
    ["PUT", "/api/problems/alpha/note"],
  ])("%s %s answers 401 AUTH_REQUIRED", async (method, path) => {
    const reply = await send(
      app,
      method,
      path,
      method === "PUT" ? { body: { content: NOTE } } : {},
    );
    expect(reply.status).toBe(401);
    expect(reply.body.code).toBe("AUTH_REQUIRED");
  });
});

describe("stars", () => {
  // Catches: a second PUT failing on the primary key or moving the star to the top of the
  // list, and a second DELETE answering 404 instead of the same state.
  it("is idempotent both ways and keeps the first star time", async () => {
    const user = await signUp(app);
    const path = "/api/problems/delta/star";
    expect(await data<StarStateDto>(app, "PUT", path, user)).toEqual({ starred: true });
    const [first] = await data<StarredProblemDto[]>(app, "GET", "/api/me/stars", user);
    expect(await data<StarStateDto>(app, "PUT", path, user)).toEqual({ starred: true });
    expect(await data<StarStateDto>(app, "GET", path, user)).toEqual({ starred: true });
    expect(await data<StarredProblemDto[]>(app, "GET", "/api/me/stars", user)).toEqual([first]);

    expect(await data<StarStateDto>(app, "DELETE", path, user)).toEqual({ starred: false });
    expect(await data<StarStateDto>(app, "DELETE", path, user)).toEqual({ starred: false });
    expect(await data<StarStateDto>(app, "GET", path, user)).toEqual({ starred: false });
    expect(await data<StarredProblemDto[]>(app, "GET", "/api/me/stars", user)).toEqual([]);
  });

  // Catches: starring or noting an archived or unknown problem instead of a 404.
  it.each([
    ["PUT", "star"],
    ["DELETE", "star"],
    ["GET", "star"],
    ["GET", "note"],
    ["PUT", "note"],
  ])("%s %s answers 404 for archived and unknown problems", async (method, what) => {
    for (const slug of ["zulu", "no-such-problem"]) {
      const reply = await send(app, method, `/api/problems/${slug}/${what}`, {
        cookie: ada.cookie,
        body: method === "PUT" && what === "note" ? { content: NOTE } : undefined,
      });
      expect(reply.status, slug).toBe(404);
      expect(reply.body.code).toBe("NOT_FOUND");
    }
  });

  // Catches: wrong order, another user's stars or solves leaking in, archived problems listed,
  // or a summary field mapped wrongly.
  it("lists the caller's stars newest first with their own solved flags", async () => {
    const user = await signUp(app);
    const at = (minute: number) => new Date(Date.UTC(2026, 10, 29, 12, minute));
    await t.db.insert(star).values([
      { userId: user.id, problemId: ids.get("alpha")!, createdAt: at(1) },
      { userId: user.id, problemId: ids.get("bravo")!, createdAt: at(3) },
      { userId: user.id, problemId: ids.get("delta")!, createdAt: at(2) },
      { userId: user.id, problemId: ids.get("zulu")!, createdAt: at(4) },
      { userId: bob.id, problemId: ids.get("charlie")!, createdAt: at(5) },
    ]);
    await t.db.insert(solved).values([
      { userId: user.id, problemId: ids.get("bravo")! },
      { userId: bob.id, problemId: ids.get("alpha")! },
    ]);

    const stars = await data<StarredProblemDto[]>(app, "GET", "/api/me/stars", user);
    expect(stars.map((s) => [s.slug, s.solved])).toEqual([
      ["bravo", true],
      ["delta", false],
      ["alpha", false],
    ]);
    expect(stars[2]).toEqual({
      slug: "alpha",
      title: "Title of alpha",
      difficulty: "easy",
      tags: ["a-tag", "b-tag"],
      isPremium: false,
      solved: false,
      starredAt: "2026-11-29T12:01:00.000Z",
    });
  });
});

// A database of its own: the limit needs more problems than the shared fixtures have.
describe("star list limit", () => {
  let own: TestDb;
  beforeAll(async () => {
    own = await createTestDb();
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await own?.close();
  });

  // Catches: an unbounded list, or the limit cutting off the newest stars instead of the oldest.
  it(`returns the newest ${MAX_STARS_LISTED} stars`, async () => {
    const ownApp = createAuthApp(own.db);
    const user = await signUp(ownApp);
    const total = MAX_STARS_LISTED + 5;
    const slugs = Array.from({ length: total }, (_, i) => `bulk-${String(i).padStart(3, "0")}`);
    const ownIds = await insertProblems(
      own.db,
      slugs.map((slug) => ({ slug })),
    );
    await own.db.insert(star).values(
      slugs.map((slug, i) => ({
        userId: user.id,
        problemId: ownIds.get(slug)!,
        createdAt: new Date(Date.UTC(2026, 0, 1) + i * 1000),
      })),
    );
    const stars = await data<StarredProblemDto[]>(ownApp, "GET", "/api/me/stars", user);
    expect(stars).toHaveLength(MAX_STARS_LISTED);
    expect(stars[0]!.slug).toBe(slugs[total - 1]);
    expect(stars.at(-1)!.slug).toBe(slugs[total - MAX_STARS_LISTED]);
  });

  // Catches: a crash (modulo by zero) when no problem can be picked.
  it("GET /api/potd answers 404 when there is no candidate", async () => {
    const empty = await createTestDb();
    try {
      const reply = await send(createAuthApp(empty.db), "GET", "/api/potd");
      expect(reply.status).toBe(404);
      expect(reply.body.code).toBe("NOT_FOUND");
      // Content may be seeded a moment later; a cached 404 would hide the card for minutes.
      expect(reply.headers.get("cache-control")).toBe("no-store");
    } finally {
      await empty.close();
    }
  });
});

describe("notes", () => {
  // Catches: the "no note" shape differing from the DTO (missing fields, 404 instead).
  it("reads as null before anything is written", async () => {
    expect(await data<NoteDto>(app, "GET", "/api/problems/bravo/note", ada)).toEqual({
      slug: "bravo",
      content: null,
      updatedAt: null,
    });
  });

  // Catches: content altered on the way in or out, a second save failing on the primary key,
  // or one user's note visible to another.
  it("round-trips, replaces and stays private to its author", async () => {
    const path = "/api/problems/alpha/note";
    const saved = await data<NoteDto>(app, "PUT", path, { ...ada, body: { content: NOTE } });
    expect(saved).toMatchObject({ slug: "alpha", content: NOTE });
    expect(Date.parse(saved.updatedAt!)).not.toBeNaN();
    expect(await data<NoteDto>(app, "GET", path, ada)).toEqual(saved);

    const edited = doc({ type: "paragraph", content: [{ type: "text", text: "Second try" }] });
    await data<NoteDto>(app, "PUT", path, { ...ada, body: { content: edited } });
    expect((await data<NoteDto>(app, "GET", path, ada)).content).toEqual(edited);

    expect(await data<NoteDto>(app, "GET", path, bob)).toMatchObject({ content: null });
  });

  // Catches: a cleared editor leaving an empty note behind instead of deleting it.
  it("deletes the note when an empty document is saved", async () => {
    const path = "/api/problems/delta/note";
    await data<NoteDto>(app, "PUT", path, { ...ada, body: { content: NOTE } });
    expect(await data<NoteDto>(app, "PUT", path, { ...ada, body: { content: EMPTY_DOC } })).toEqual(
      { slug: "delta", content: null, updatedAt: null },
    );
    expect(await data<NoteDto>(app, "GET", path, ada)).toEqual({
      slug: "delta",
      content: null,
      updatedAt: null,
    });
  });

  const javascriptLink = doc({
    type: "paragraph",
    content: [
      {
        type: "text",
        text: "click",
        marks: [{ type: "link", attrs: { href: "javascript:alert(document.cookie)" } }],
      },
    ],
  });
  const textDoc = (text: string) => doc({ type: "paragraph", content: [{ type: "text", text }] });
  /** A one-paragraph note whose stored JSON is exactly `bytes` long, padded with `unit`. */
  const noteOfBytes = (bytes: number, unit: string) => {
    const unitBytes = Buffer.byteLength(unit, "utf8");
    const frame = Buffer.byteLength(JSON.stringify(textDoc("a")), "utf8") - 1;
    const room = bytes - frame;
    return textDoc(unit.repeat(Math.floor(room / unitBytes)) + "a".repeat(room % unitBytes));
  };

  // Catches: the size limit counted in characters (JS string length) instead of stored bytes,
  // or an off-by-one at the limit.
  it.each([
    ["exactly at the limit", noteOfBytes(MAX_NOTE_BYTES, "a"), 200],
    ["one byte over the limit", noteOfBytes(MAX_NOTE_BYTES + 1, "a"), 413],
    ["over the limit in bytes but not in characters", noteOfBytes(MAX_NOTE_BYTES + 3, "€"), 413],
  ])("a note %s answers %i", async (_, content, status) => {
    const reply = await send(app, "PUT", "/api/problems/charlie/note", {
      cookie: bob.cookie,
      body: { content },
    });
    expect(reply.status).toBe(status);
  });

  // Guards the fixtures above: the multibyte note really is under the limit in characters.
  it("builds the multibyte note under the limit in characters", () => {
    const json = JSON.stringify(noteOfBytes(MAX_NOTE_BYTES + 3, "€"));
    expect(Buffer.byteLength(json, "utf8")).toBe(MAX_NOTE_BYTES + 3);
    expect(json.length).toBeLessThan(MAX_NOTE_BYTES);
  });

  // Catches: one user's stars or note stored by a shared cache and served to someone else.
  it.each([
    ["GET", "/api/problems/alpha/star"],
    ["GET", "/api/me/stars"],
    ["GET", "/api/problems/alpha/note"],
    ["PUT", "/api/problems/alpha/star"],
  ])("%s %s is private and never cached", async (method, path) => {
    const reply = await send(app, method, path, ada);
    expect(reply.status).toBe(200);
    expect(reply.headers.get("cache-control")).toBe("private, no-store");
    expect(reply.headers.get("vary")).toMatch(/cookie/i);
  });

  const unknownNode = doc({ type: "iframe", attrs: { src: "https://example.com" } });
  let deep: unknown = { type: "text", text: "x" };
  for (let i = 0; i < 40; i += 1) deep = { type: "blockquote", content: [deep] };
  const oversized = doc(
    ...Array.from({ length: 70 }, () => ({
      type: "paragraph",
      content: [{ type: "text", text: "x".repeat(1024) }],
    })),
  );

  // Catches: unsafe or malformed content reaching the database, or a wrong status for it.
  it.each([
    ["a javascript: link", { content: javascriptLink }, 400],
    ["an unknown node type", { content: unknownNode }, 400],
    ["nesting past the depth limit", { content: doc(deep) }, 400],
    [`content over ${MAX_NOTE_BYTES} bytes`, { content: oversized }, 413],
    ["a body with no content", {}, 400],
    ["a body that is not JSON", "{not json", 400],
    // Postgres jsonb refuses NUL; unchecked, it would fail on insert as a 500.
    ["text with a NUL character", { content: textDoc("a\u0000b") }, 400],
    ["text that is not valid Unicode", { content: textDoc("half \uD800") }, 400],
    ["a body over 128 KB", { content: textDoc("x".repeat(130 * 1024)) }, 413],
  ])("rejects %s with VALIDATION", async (_, body, status) => {
    const path = "/api/problems/bravo/note";
    const reply = await send(app, "PUT", path, { cookie: bob.cookie, body });
    expect(reply.status).toBe(status);
    expect(reply.body.code).toBe("VALIDATION");
    expect(await data<NoteDto>(app, "GET", path, bob)).toMatchObject({ content: null });
  });

  // Catches: autosave or a script hammering the database without limit, or one user's limit
  // blocking another.
  it("limits note writes per user", async () => {
    const limited = routerApp(t.db, { noteWriteLimit: { max: 2, windowMs: 60_000 } });
    const path = "/api/problems/alpha/note";
    const save = (who: SignedIn) => send(limited, "PUT", path, { ...who, body: { content: NOTE } });
    expect((await save(ada)).status).toBe(200);
    expect((await save(ada)).status).toBe(200);
    const third = await save(ada);
    expect(third.status).toBe(429);
    expect(third.body.code).toBe("RATE_LIMITED");
    expect(Number(third.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await save(bob)).status).toBe(200);
  });
});

describe("GET /api/potd", () => {
  const potdAt = async (iso: string, cookie?: string) => {
    const pinned = routerApp(t.db, { now: () => new Date(iso) });
    return data<ProblemOfTheDayDto>(pinned, "GET", "/api/potd", { cookie });
  };
  const days = Array.from({ length: 30 }, (_, i) =>
    new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10),
  );

  // Catches: a pick that changes during the day (time of day or process leaking into it).
  it("picks the same problem all day", async () => {
    const morning = await potdAt("2026-11-29T00:00:00.000Z");
    const evening = await potdAt("2026-11-29T23:59:59.999Z");
    expect(morning.date).toBe("2026-11-29");
    expect(evening).toEqual(morning);
  });

  // Catches: premium or archived problems picked, or the hash ignoring the date.
  it("spreads days over every free, live problem and nothing else", async () => {
    const picks = new Set<string>();
    for (const day of days) {
      const potd = await potdAt(`${day}T12:00:00.000Z`);
      expect(potd.date).toBe(day);
      // The documented rule: FNV-1a of the date, modulo the candidates ordered by slug.
      expect(potd.problem.slug).toBe(POTD_CANDIDATES[fnv1a32(day) % POTD_CANDIDATES.length]);
      picks.add(potd.problem.slug);
    }
    expect([...picks].sort()).toEqual(POTD_CANDIDATES);
  });

  // Catches: the day taken from local time, flipping the pick away from UTC midnight.
  it("rolls over at UTC midnight", async () => {
    const before = await potdAt("2026-11-29T23:59:59.999Z");
    const after = await potdAt("2026-11-30T00:00:00.000Z");
    const offset = await potdAt("2026-11-29T20:30:00-05:00");
    expect([before.date, after.date, offset.date]).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-11-30",
    ]);
    expect(offset).toEqual(after);
  });

  // Catches: one viewer's solved tick shown to another, or cached in a shared cache.
  it("marks it solved for the viewer only and caches only the anonymous answer", async () => {
    const solver = await signUp(app);
    const today = await data<ProblemOfTheDayDto>(app, "GET", "/api/potd");
    await t.db
      .insert(solved)
      .values({ userId: solver.id, problemId: ids.get(today.problem.slug)! });

    const anonymous = await send<ProblemOfTheDayDto>(app, "GET", "/api/potd");
    expect(anonymous.body.data!.problem.solved).toBe(false);
    expect(anonymous.headers.get("cache-control")).toBe("public, max-age=300");
    expect(anonymous.headers.get("vary")).toMatch(/cookie/i);

    const signedIn = await send<ProblemOfTheDayDto>(app, "GET", "/api/potd", solver);
    expect(signedIn.body.data!.problem).toEqual({ ...today.problem, solved: true });
    expect(signedIn.headers.get("cache-control")).toBe("private, no-store");
    expect(signedIn.headers.get("vary")).toMatch(/cookie/i);

    // A fresh viewer: bob solved alpha in the stars test, which is today's pick one day in three.
    const other = await send<ProblemOfTheDayDto>(app, "GET", "/api/potd", await signUp(app));
    expect(other.body.data!.problem.solved).toBe(false);
  });
});
