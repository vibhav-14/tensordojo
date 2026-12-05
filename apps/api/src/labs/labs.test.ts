import type { LabSummaryDto } from "@tensordojo/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authClient, createAuthApp } from "../auth/testing.js";
import { loadContentFromDisk } from "../content/loader.js";
import { syncContent } from "../content/sync.js";
import { lab, lesson } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import type { LabDetail } from "./queries.js";

// Seeding PGlite from the real content tree can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

/** content/labs/labs.yaml as the index must present it: by category, then position. */
const LABS = [
  { key: "activation-explorer", category: "functions" },
  { key: "matrix-transform-2d", category: "linear-algebra" },
  { key: "gradient-descent-path", category: "optimization" },
  { key: "softmax-temperature", category: "probability" },
  { key: "set-operations", category: "sets" },
  { key: "summation-explorer", category: "sums" },
];

const SUMMARY_KEYS = ["category", "key", "summary", "title"];
const DETAIL_KEYS = [...SUMMARY_KEYS, "lessons"].sort();
const LESSON_KEYS = ["courseSlug", "slug", "title"];

type App = ReturnType<typeof createAuthApp>;

describe("labs read API", () => {
  let t: TestDb;
  let app: App;

  beforeAll(async () => {
    t = await createTestDb();
    await syncContent(t.db, await loadContentFromDisk());
    app = createAuthApp(t.db);
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await t?.close();
  });

  async function getData<T>(path: string): Promise<T> {
    const res = await app.request(path);
    expect(res.status, `${path} status`).toBe(200);
    const body = (await res.json()) as { status: string; data: T };
    expect(body.status).toBe("success");
    return body.data;
  }

  // Catches: labs in file order or by position alone (positions run across categories), a
  // dropped lab, or a row mapped wholesale with its content hash and archive flag.
  it("lists every live lab by category, then position, with exactly the DTO fields", async () => {
    const labs = await getData<LabSummaryDto[]>("/api/labs");
    expect(labs.map((l) => ({ key: l.key, category: l.category }))).toEqual(LABS);
    for (const entry of labs) expect(Object.keys(entry).sort()).toEqual(SUMMARY_KEYS);
    expect(labs[0]).toMatchObject({
      title: "Activation Explorer",
      summary: expect.stringMatching(/^Plot sigmoid, tanh, ReLU and leaky ReLU/),
    });
  });

  // Catches: the detail missing the lessons that embed the lab, listing a lesson that only
  // names it in prose, or extra fields leaking out.
  it("returns one lab with the lessons that embed it", async () => {
    const detail = await getData<LabDetail>("/api/labs/activation-explorer");
    expect(Object.keys(detail).sort()).toEqual(DETAIL_KEYS);
    for (const ref of detail.lessons) expect(Object.keys(ref).sort()).toEqual(LESSON_KEYS);
    expect(detail).toMatchObject({ key: "activation-explorer", category: "functions" });
    expect(detail.lessons).toEqual([
      {
        courseSlug: "mathematics-for-machine-learning",
        slug: "functions-and-mappings",
        title: "Functions and mappings",
      },
    ]);
  });

  it("returns an empty lesson list for a lab no lesson embeds yet", async () => {
    const detail = await getData<LabDetail>("/api/labs/gradient-descent-path");
    expect(detail.lessons).toEqual([]);
  });

  // Catches: an unknown key answered with an empty 200, and a 404 a cache may keep.
  it("answers an unknown key with a 404 that is never cached", async () => {
    const res = await app.request("/api/labs/no-such-lab");
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ status: "error", code: "NOT_FOUND" });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  // Catches, on either route: a visitor's answer not cached, a signed-in answer (which may
  // carry a session refresh Set-Cookie) marked public, or either sent without Vary: Cookie.
  it.each(["/api/labs", "/api/labs/set-operations"])(
    "caches %s for visitors only",
    async (path) => {
      const { cookie } = await authClient(app).signUp();
      for (const [headers, cacheControl] of [
        [{}, "public, max-age=300"],
        [{ cookie }, "private, no-store"],
      ] as const) {
        const res = await app.request(path, { headers });
        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toBe(cacheControl);
        expect(res.headers.get("vary")).toMatch(/\bCookie\b/);
      }
    },
  );

  // Catches: an archived lab still listed or opened, or an archived lesson still offered as
  // "used in".
  it("leaves out archived labs and archived lessons", async () => {
    await t.db.update(lab).set({ isArchived: true }).where(eq(lab.key, "softmax-temperature"));
    await t.db
      .update(lesson)
      .set({ isArchived: true })
      .where(eq(lesson.slug, "functions-and-mappings"));
    try {
      const labs = await getData<LabSummaryDto[]>("/api/labs");
      expect(labs.map((l) => l.key)).not.toContain("softmax-temperature");
      expect((await app.request("/api/labs/softmax-temperature")).status).toBe(404);
      const detail = await getData<LabDetail>("/api/labs/activation-explorer");
      expect(detail.lessons).toEqual([]);
    } finally {
      await t.db.update(lab).set({ isArchived: false }).where(eq(lab.key, "softmax-temperature"));
      await t.db
        .update(lesson)
        .set({ isArchived: false })
        .where(eq(lesson.slug, "functions-and-mappings"));
    }
  });
});
