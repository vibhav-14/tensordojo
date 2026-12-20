import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import type { LessonDto, LibraryReadingDto } from "@tensordojo/shared";
import { E2E_API_URL } from "../playwright.config";
import { expect, test } from "./fixtures";

// Runs against the suite's real API seeded from content/. The expected readings are read from
// the seeded API, so the spec holds as content grows; the API tests pin the merge rules.

const MATHS_SLUG = "mathematics-for-machine-learning";
// A lesson whose readings span two levels, and one with none.
const READING_LESSON = "gradient-descent";
const NO_READING_LESSON = "reading-set-notation";

async function apiData<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${E2E_API_URL}${path}`);
  expect(res.status(), path).toBe(200);
  return ((await res.json()) as { data: T }).data;
}
const main = (page: Page) => page.getByRole("main");
const works = (page: Page) => main(page).getByRole("article");

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    results.violations.map((v) => `${v.id} (${v.nodes.map((n) => n.target).join(" ; ")})`),
    "axe violations",
  ).toEqual([]);
}

// Catches: a work listed once per citing lesson, a citing lesson missing or linking nowhere, or
// an outbound link that hands the page to the site it opens.
test("library: lists every work once with links to the lessons citing it", async ({
  page,
  request,
}) => {
  const library = await apiData<LibraryReadingDto[]>(request, "/api/library");
  expect(library.length, "the seeded content cites readings").toBeGreaterThan(0);
  await page.goto("/library");
  await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
  await expect(page).toHaveTitle("Library · TensorDojo");
  await expect(works(page)).toHaveCount(library.length);

  const shared = library.find((w) => w.citations.length > 1) ?? library[0]!;
  const card = works(page).filter({ has: page.getByRole("heading", { name: shared.title }) });
  await expect(card.getByRole("list").getByRole("link")).toHaveText(
    shared.citations.map((c) => c.lessonTitle),
  );
  const external = card.getByRole("heading", { level: 2 }).getByRole("link");
  if (shared.url) {
    await expect(external).toHaveAttribute("href", shared.url);
    await expect(external).toHaveAttribute("target", "_blank");
    await expect(external).toHaveAttribute("rel", "noopener noreferrer");
  }
  const first = shared.citations[0]!;
  await card.getByRole("link", { name: first.lessonTitle, exact: true }).click();
  await expect(page).toHaveURL(`/learn/${first.courseSlug}/${first.lessonSlug}`);
});

// Catches: filters that do not reach the server through the URL, a filter ignored, or a view
// with no way back to every reading.
test("library: filters by kind and search through the URL query", async ({ page, request }) => {
  const library = await apiData<LibraryReadingDto[]>(request, "/api/library");
  const papers = library.filter((w) => w.kind === "paper");
  expect(papers.length, "the seeded content cites a paper").toBeGreaterThan(0);

  await page.goto("/library");
  await page.getByLabel("Kind").selectOption("paper");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/[?&]kind=paper(&|$)/);
  await expect(works(page)).toHaveCount(papers.length);

  const target = papers[0]!;
  await page.getByLabel("Search").fill(target.authors[0]!);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/[?&]q=/);
  await expect(main(page).getByRole("heading", { level: 2, name: target.title })).toBeVisible();

  await page.goto("/library?q=no-such-reading-anywhere");
  await expect(page.getByText("No reading matches these filters")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(works(page)).toHaveCount(library.length);
});

// Catches: the lesson page losing its readings, levels in the wrong order, or an empty "Go
// deeper" section on a lesson without readings.
test("lesson: Go deeper lists the readings by level, and is absent without any", async ({
  page,
  request,
}) => {
  const lesson = await apiData<LessonDto>(
    request,
    `/api/courses/${MATHS_SLUG}/lessons/${READING_LESSON}`,
  );
  expect(lesson.readings.length).toBeGreaterThan(0);
  await page.goto(`/learn/${MATHS_SLUG}/${READING_LESSON}`);
  const section = page.getByRole("region", { name: "Go deeper" });
  await expect(section.getByRole("heading", { level: 4 })).toHaveCount(lesson.readings.length);
  const order = ["intro", "core", "advanced"];
  const levels = order.filter((l) => lesson.readings.some((r) => r.level === l));
  await expect(section.getByRole("heading", { level: 3 })).toHaveText(
    levels.map((l) => ({ intro: "Introductory", core: "Core", advanced: "Advanced" })[l]!),
  );

  await page.goto(`/learn/${MATHS_SLUG}/${NO_READING_LESSON}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Go deeper" })).toHaveCount(0);
});

for (const theme of ["dark", "light"] as const) {
  test(`no WCAG A/AA violations on the library and a lesson's readings in ${theme} theme`, async ({
    page,
  }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), theme);
    for (const path of [
      "/library",
      "/library?kind=paper",
      `/learn/${MATHS_SLUG}/${READING_LESSON}`,
    ]) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(main(page).getByRole("heading", { level: 1 })).toBeVisible();
      if (path.startsWith("/learn")) {
        await expect(page.getByRole("region", { name: "Go deeper" })).toBeVisible();
      }
      await expectNoAxeViolations(page);
    }
  });
}

test("the library and a lesson's readings never scroll sideways at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/library", `/learn/${MATHS_SLUG}/${READING_LESSON}`]) {
    await page.goto(path);
    await expect(main(page).getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
});
