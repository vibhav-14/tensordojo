import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import type { RoadmapDto, RoadmapSummaryDto, TopicMapDto } from "@tensordojo/shared";
import { courseName, neighbours, reachable } from "../components/topic-map/graph";
import { E2E_API_URL, E2E_CLIENT_IP_HEADER } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's real API and seeded database (playwright.config.ts). The expected
// roadmaps and lessons are read from that API, so the spec holds as the curriculum grows; the
// API tests pin the exact content. Lesson pages belong to another slice, so lesson links are
// checked by URL only. Marking lessons done has no API here yet, so signed-in rendering is
// checked with no progress; completion is covered by the API tests.

const SECTION_LABELS: Record<RoadmapSummaryDto["section"], string> = {
  learn: "Learn",
  build: "Build",
  both: "Learn and build",
};

const randomOctet = () => 1 + Math.floor(Math.random() * 254);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lessonUrl = (l: { courseSlug: string; slug: string }) => `/learn/${l.courseSlug}/${l.slug}`;

test.beforeEach(async ({ page }) => {
  // A fresh client address per test keeps better-auth's sign-up limiter out of the way.
  const ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  await page.setExtraHTTPHeaders({ [E2E_CLIENT_IP_HEADER]: ip });
});

async function apiData<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${E2E_API_URL}${path}`);
  expect(res.status(), path).toBe(200);
  return ((await res.json()) as { data: T }).data;
}

/** The first roadmap the seeded content lists, in full. */
async function firstRoadmap(request: APIRequestContext): Promise<RoadmapDto> {
  const [summary] = await apiData<RoadmapSummaryDto[]>(request, "/api/roadmaps");
  expect(summary, "the seeded content has a roadmap").toBeDefined();
  return apiData<RoadmapDto>(request, `/api/roadmaps/${summary!.slug}`);
}

const topicMap = (request: APIRequestContext) => apiData<TopicMapDto>(request, "/api/topic-map");

const main = (page: Page) => page.getByRole("main");
const graph = (page: Page) => main(page).getByRole("group", { name: /^Prerequisite graph of/ });
const node = (page: Page, title: string) =>
  graph(page).getByRole("button", { name: new RegExp(`^${escapeRegExp(title)}\\.`) });
const panel = (page: Page) => main(page).getByRole("complementary", { name: /./ });
const focusedNodeId = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute("data-node-id") ?? null);

/** Waits until React has hydrated `selector`, so client-side state is live. */
async function waitForHydration(page: Page, selector: string) {
  await page.waitForFunction((s) => {
    const el = document.querySelector(s);
    return el !== null && Object.keys(el).some((key) => key.startsWith("__reactProps"));
  }, selector);
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    results.violations.map((v) => `${v.id} (${v.nodes.length})`),
    "axe violations",
  ).toEqual([]);
}

/** Creates a fresh account through the sign-up form and lands on `redirect`. */
async function signUp(page: Page, redirect: string) {
  const email = `roadmaps-${Date.now()}-${test.info().workerIndex}-${randomOctet()}@example.com`;
  await page.goto(`/auth?mode=signup&redirect=${encodeURIComponent(redirect)}`);
  await page.getByLabel("Name", { exact: true }).fill("Ada Roadmap");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(redirect);
}

/** A lesson some other lesson needs, so the map has a column to its right. */
function lessonWithDependants(map: TopicMapDto) {
  const { succs } = neighbours(map);
  const lesson = map.nodes.find((n) => (succs.get(n.id)?.length ?? 0) > 0);
  expect(lesson, "the seeded content has a prerequisite").toBeDefined();
  return lesson!;
}

/** A lesson whose ancestry leaves some other lesson out, so selecting it dims that one. */
function lessonThatDims(map: TopicMapDto) {
  const { preds, succs } = neighbours(map);
  const lesson = map.nodes.find((n) => {
    const chain = new Set([n.id, ...reachable(n.id, preds), ...reachable(n.id, succs)]);
    return chain.size < map.nodes.length;
  });
  expect(lesson, "the seeded content has unrelated lessons").toBeDefined();
  return lesson!;
}

test("a visitor sees the roadmaps and opens one's milestone path", async ({ page, request }) => {
  const roadmap = await firstRoadmap(request);
  const lessons = roadmap.steps.flatMap((s) => s.lessons);

  await page.goto("/roadmaps");
  await expect(page.getByRole("heading", { level: 1, name: "Roadmaps" })).toBeVisible();
  const card = main(page).getByRole("article", { name: roadmap.title, exact: true });
  await expect(card).toContainText(plural(roadmap.lessonCount, "lesson", "lessons"));
  await expect(card).toContainText(SECTION_LABELS[roadmap.section]);
  await expect(page.getByRole("progressbar")).toHaveCount(0);

  await card.getByRole("link", { name: roadmap.title }).click();
  await expect(page).toHaveURL(`/roadmaps/${roadmap.slug}`);
  await expect(page).toHaveTitle(`${roadmap.title} · TensorDojo`);
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(
    roadmap.steps.map((s) => s.title),
  );
  for (const step of roadmap.steps) {
    await expect(main(page).getByRole("region", { name: step.title }).getByRole("link")).toHaveText(
      step.lessons.map((l) => l.title),
    );
  }
  const first = lessons[0]!;
  await expect(main(page).getByRole("link", { name: first.title }).first()).toHaveAttribute(
    "href",
    lessonUrl(first),
  );
  await expect(main(page).getByRole("link", { name: "Start the roadmap" })).toHaveAttribute(
    "href",
    lessonUrl(first),
  );
  await expect(main(page)).toContainText(`Next up: ${first.title}`);
});

test("a signed-in learner sees their progress, starting at zero", async ({ page, request }) => {
  const roadmap = await firstRoadmap(request);
  const progress = `0 of ${roadmap.lessonCount} lessons completed`;
  await signUp(page, "/roadmaps");
  await expect(
    main(page).getByRole("progressbar", { name: `${roadmap.title} progress` }),
  ).toHaveAttribute("aria-valuetext", progress);

  await page.goto(`/roadmaps/${roadmap.slug}`);
  await expect(
    main(page).getByRole("progressbar", { name: `${roadmap.title} progress` }),
  ).toHaveAttribute("aria-valuetext", progress);
  const step = roadmap.steps[0]!;
  await expect(main(page).getByRole("region", { name: step.title })).toContainText(
    `Step 1 · 0/${step.lessons.length} completed`,
  );
  await expect(main(page).getByRole("link", { name: "Sign in" })).toHaveCount(0);
});

test("an unknown roadmap shows a not-found page", async ({ page }) => {
  await page.goto("/roadmaps/no-such-roadmap");
  await expect(page.getByRole("heading", { name: "We could not find that roadmap" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See all roadmaps" })).toHaveAttribute(
    "href",
    "/roadmaps",
  );
});

test("the topic map draws the lessons and their prerequisites", async ({ page, request }) => {
  const map = await topicMap(request);
  await page.goto("/topics/map");
  await expect(page.getByRole("heading", { level: 1, name: "Topic map" })).toBeVisible();
  await expect(graph(page).getByRole("button")).toHaveCount(map.nodes.length);
  await expect(page.locator("[data-edge]")).toHaveCount(map.edges.length);
  const edge = map.edges[0]!;
  await expect(page.locator(`[data-edge="${edge.from}>${edge.to}"]`)).toHaveCount(1);
  await expect(main(page).getByRole("list", { name: "Courses" })).toContainText(
    courseName(map.nodes[0]!.courseSlug),
  );
});

test("selecting a lesson opens its details and keyboard moves through the map", async ({
  page,
  request,
}) => {
  const map = await topicMap(request);
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const { preds, succs } = neighbours(map);
  const lesson = lessonWithDependants(map);

  await page.goto("/topics/map");
  await waitForHydration(page, "[data-node-id]");

  await node(page, lesson.title).click();
  await expect(panel(page).getByRole("heading", { name: lesson.title })).toBeVisible();
  await expect(panel(page)).toContainText(`Module: ${lesson.moduleTitle}`);
  await expect(panel(page).getByRole("link", { name: "Open the lesson" })).toHaveAttribute(
    "href",
    lessonUrl(lesson),
  );
  const related = [...(preds.get(lesson.id) ?? []), ...(succs.get(lesson.id) ?? [])];
  await expect(panel(page).getByRole("listitem")).toHaveText(
    related.map((id) => `${byId.get(id)!.title}, show on the map`),
  );
  await expect(main(page).getByRole("status")).toContainText(`${lesson.title}: details shown`);

  // Escape closes the panel and leaves focus on the lesson; arrows then move between lessons
  // (it has a dependant, so there is a column to its right).
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(node(page, lesson.title)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => focusedNodeId(page)).not.toBe(lesson.id);
  const moved = (await focusedNodeId(page))!;
  expect(byId.has(moved)).toBe(true);
  await page.keyboard.press("Enter");
  await expect(panel(page).getByRole("heading", { name: byId.get(moved)!.title })).toBeVisible();

  // Tab reaches the graph as a single stop, on the lesson last moved to.
  await page.keyboard.press("Escape");
  await main(page).getByRole("button", { name: "Fit to view" }).focus();
  await page.keyboard.press("Tab");
  await expect.poll(() => focusedNodeId(page)).toBe(moved);
});

test("'View as list' shows the map as an accessible list", async ({ page, request }) => {
  const map = await topicMap(request);
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const { preds } = neighbours(map);
  const lesson = map.nodes.find((n) => (preds.get(n.id)?.length ?? 0) > 0)!;
  const needs = preds.get(lesson.id)!.map((id) => byId.get(id)!.title);

  await page.goto("/topics/map");
  await waitForHydration(page, "[data-node-id]");
  await main(page).getByRole("button", { name: "View as list" }).click();
  await expect(graph(page)).toHaveCount(0);
  const list = main(page).getByRole("region", { name: "Lessons and their prerequisites" });
  await expect(list.getByRole("listitem")).toHaveCount(map.nodes.length);
  const item = list
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: lesson.title, exact: true }) });
  await expect(item).toContainText(`Needs: ${needs.join(", ")}`);
  await expect(item.getByRole("link", { name: lesson.title, exact: true })).toHaveAttribute(
    "href",
    lessonUrl(lesson),
  );
  await expectNoAxeViolations(page);
});

/** The pages to check, with an element that shows each has rendered. */
async function pages(request: APIRequestContext) {
  const roadmap = await firstRoadmap(request);
  return [
    { path: "/roadmaps", ready: "article" },
    { path: `/roadmaps/${roadmap.slug}`, ready: "section" },
    { path: "/topics/map", ready: "[data-node-id]" },
  ];
}

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on the roadmap and topic map pages in ${theme} theme`, async ({
    page,
    request,
  }) => {
    const lesson = lessonThatDims(await topicMap(request));
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    for (const { path, ready } of await pages(request)) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.locator(ready).first()).toBeVisible();
      await waitForHydration(page, "header a");
      await expectNoAxeViolations(page);
    }
    // With a lesson selected: the panel, the highlighted chain and dimmed lessons.
    await node(page, lesson.title).click();
    await expect(panel(page)).toBeVisible();
    await expect(page.locator("[data-dimmed]").first()).toBeAttached();
    await expectNoAxeViolations(page);
  });
}

test("no page scrolls sideways at 360 px", async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const { path, ready } of await pages(request)) {
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} horizontal overflow`).toBeLessThanOrEqual(0);
  }
});

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

for (const shot of [
  { name: "roadmap-dark-1280", page: "roadmap", theme: "dark" },
  { name: "topic-map-light-1280", page: "topic-map", theme: "light" },
] as const) {
  test(`screenshot ${shot.name}`, async ({ page, request }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), shot.theme);
    await page.setViewportSize({ width: 1280, height: 900 });
    const path =
      shot.page === "roadmap" ? `/roadmaps/${(await firstRoadmap(request)).slug}` : "/topics/map";
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", shot.theme);
    await waitForHydration(page, "header a");
    if (shot.page === "topic-map") {
      await node(page, lessonWithDependants(await topicMap(request)).title).click();
    }
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${outDir}${shot.name}.png`, fullPage: true });
  });
}
