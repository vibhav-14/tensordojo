import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import type { LessonDto, LibraryCourseDto, LibraryReadingDto } from "@tensordojo/shared";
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

/** One card: a work under a topic, with that topic's citations. */
type Entry = { course: LibraryCourseDto; topic: string; work: LibraryReadingDto };
const entries = (library: LibraryCourseDto[]): Entry[] =>
  library.flatMap((course) =>
    course.modules.flatMap(({ slug, title: topic }) =>
      course.readings
        .map((work) => ({
          ...work,
          citations: work.citations.filter((c) => c.moduleSlug === slug),
        }))
        .filter((work) => work.citations.length > 0)
        .map((work) => ({ course, topic, work })),
    ),
  );

/** The titles the page lists, sorted; each work's name ends in a note for screen readers. */
async function expectTitles(page: Page, expected: Entry[]) {
  expect(expected.length, "the filter keeps something").toBeGreaterThan(0);
  await expect(works(page)).toHaveCount(expected.length);
  const shown = await works(page).getByRole("heading", { level: 4 }).allTextContents();
  for (const { work } of expected) {
    expect(
      shown.some((text) => text.includes(work.title)),
      work.title,
    ).toBe(true);
  }
}

// Catches: courses or topics missing, empty or out of order, a work missing under a
// topic that cites it, a citing lesson missing or linking nowhere, or an outbound link that hands the page to
// the site it opens.
test("library: groups works by course and topic, with links to the lessons citing them", async ({
  page,
  request,
}) => {
  const library = await apiData<LibraryCourseDto[]>(request, "/api/library");
  expect(library.length, "the seeded content cites readings").toBeGreaterThan(0);
  await page.goto("/library");
  await expect(main(page).getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
  await expect(page).toHaveTitle("Library · TensorDojo");
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(
    library.map((c) => c.title),
  );
  await expect(works(page)).toHaveCount(entries(library).length);

  const { course, topic, work } =
    entries(library).find((e) => e.work.citations.length > 1) ?? entries(library)[0]!;
  const section = main(page).getByRole("region", { name: course.title, exact: true });
  await expect(section.getByRole("heading", { level: 3 })).toHaveText([
    ...new Set(entries([course]).map((e) => e.topic)),
  ]);
  const card = section
    .getByRole("region", { name: topic, exact: true })
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: work.title }) });
  await expect(card.getByRole("list").getByRole("link")).toHaveText(
    work.citations.map((c) => c.lessonTitle),
  );
  if (work.url) {
    const external = card.getByRole("heading", { level: 4 }).getByRole("link");
    await expect(external).toHaveAttribute("href", work.url);
    await expect(external).toHaveAttribute("target", "_blank");
    await expect(external).toHaveAttribute("rel", "noopener noreferrer");
  }
  const first = work.citations[0]!;
  await card.getByRole("link", { name: first.lessonTitle, exact: true }).click();
  await expect(page).toHaveURL(`/learn/${course.slug}/${first.lessonSlug}`);
});

// Catches: a filter that does not reach the server through the URL or is ignored there, or a
// view with no way back to every reading.
test("library: filters by kind, author, level and course through the URL query", async ({
  page,
  request,
}) => {
  const library = await apiData<LibraryCourseDto[]>(request, "/api/library");
  const all = entries(library);
  const apply = async (url: RegExp) => {
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page).toHaveURL(url);
  };
  const papers = all.filter((e) => e.work.kind === "paper");
  expect(papers.length, "some works are not papers").toBeLessThan(all.length);

  await page.goto("/library");
  await page.getByLabel("Kind").selectOption("paper");
  await apply(/[?&]kind=paper(&|$)/);
  await expectTitles(page, papers);

  const author = papers[0]!.work.authors[0]!;
  const byAuthor = papers.filter((e) => e.work.authors.includes(author));
  expect(byAuthor.length, "some papers have other authors").toBeLessThan(papers.length);
  await page.getByLabel("Search").fill(author);
  await apply(/[?&]q=[^&]/);
  await expectTitles(page, byAuthor);

  await page.getByRole("link", { name: "Clear", exact: true }).click();
  await expect(works(page)).toHaveCount(all.length);
  await expect(page.getByLabel("Kind")).toHaveValue("");
  await expect(page.getByLabel("Search")).toHaveValue("");
  const advanced = all.filter((e) => e.work.citations.some((c) => c.level === "advanced"));
  expect(advanced.length, "some works are not advanced").toBeLessThan(all.length);
  await page.getByLabel("Level").selectOption("advanced");
  await apply(/[?&]level=advanced(&|$)/);
  await expectTitles(page, advanced);

  await page.goto("/library?q=no-such-reading-anywhere");
  await expect(main(page).getByText("No reading matches these filters")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(works(page)).toHaveCount(all.length);

  const course = library.at(-1)!;
  await page.getByLabel("Course").selectOption(course.slug);
  await apply(new RegExp(`[?&]course=${course.slug}(&|$)`));
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText([course.title]);
  await expectTitles(page, entries([course]));
  // Holds only if the server read the filter, even while a single course cites readings.
  await expect(page.getByLabel("Course")).toHaveValue(course.slug);

  // A course the library does not know means every course, as the form then shows.
  await page.goto("/library?course=no-such-course");
  await expect(works(page)).toHaveCount(all.length);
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
  const order = ["intro", "core", "advanced", "frontier"];
  const levels = order.filter((l) => lesson.readings.some((r) => r.level === l));
  await expect(section.getByRole("heading", { level: 3 })).toHaveText(
    levels.map(
      (l) =>
        ({ intro: "Introductory", core: "Core", advanced: "Advanced", frontier: "Frontier" })[l]!,
    ),
  );

  await page.goto(`/learn/${MATHS_SLUG}/${NO_READING_LESSON}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Go deeper" })).toHaveCount(0);
});

/** The page's readings are on screen, so a check of the page is not a check of an error page. */
async function expectReadingsPage(page: Page, path: string) {
  if (path.startsWith("/library")) {
    await expect(main(page).getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
    await expect(works(page).first()).toBeVisible();
  } else {
    await expect(page.getByRole("region", { name: "Go deeper" })).toBeVisible();
  }
}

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
      await expectReadingsPage(page, path);
      await expectNoAxeViolations(page);
    }
  });
}

test("the library and a lesson's readings never scroll sideways at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/library", `/learn/${MATHS_SLUG}/${READING_LESSON}`]) {
    await page.goto(path);
    await expectReadingsPage(page, path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
});
