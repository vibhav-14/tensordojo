import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { LessonDto, NotationNoteDto, ProblemDetailDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { LessonReader } from "@/components/learn/lesson-reader";
import { lessonQuery } from "@/components/learn/queries";
import { ToastProvider } from "@/components/ui/toast";
import { ProblemStatement } from "@/components/workspace/problem-statement";
import { SESSION_QUERY_KEY } from "@/lib/session";
import { SymbolsUsedHere } from "./symbols-used-here";

const SUM: NotationNoteDto = {
  slug: "summation",
  symbolLatex: "\\sum_{i=1}^{n} a_i",
  reading: "the sum of a i for i from 1 to n",
  meaning: "Add the terms $a_1, a_2, \\dots, a_n$ together.",
  exampleLatex: "\\sum_{i=1}^{3} i = 6",
};
const HAT: NotationNoteDto = {
  slug: "prediction-hat",
  symbolLatex: "\\hat{y}",
  reading: "y hat",
  meaning: "The model's **prediction**.",
  exampleLatex: null,
};

/** The KaTeX source of every formula inside `el`, from the MathML annotation KaTeX keeps. */
const formulas = (el: HTMLElement) =>
  [...el.querySelectorAll('annotation[encoding="application/x-tex"]')].map((a) => a.textContent);

const panel = () => screen.getByText("Symbols used here").closest("details")!;

describe("SymbolsUsedHere", () => {
  // Catches: a panel that opens by default and pushes the lesson text down, or a summary that
  // hides which symbols are inside.
  it("starts collapsed, with every symbol in its summary", () => {
    render(<SymbolsUsedHere notation={[SUM, HAT]} />);
    expect(panel()).not.toHaveAttribute("open");
    const summary = panel().querySelector("summary")!;
    expect(formulas(summary)).toEqual([SUM.symbolLatex, HAT.symbolLatex]);
    expect(screen.getByText(/y hat/)).not.toBeVisible();
  });

  // Catches: a missing reading, meaning or example, Markdown in the meaning shown raw, or an
  // "Example" label left on an entry that has none.
  it("opens to show how to read each symbol, what it means and its example", async () => {
    render(<SymbolsUsedHere notation={[SUM, HAT]} />);
    await userEvent.setup().click(screen.getByText("Symbols used here"));
    expect(panel()).toHaveAttribute("open");

    const [sum, hat] = within(panel()).getAllByRole("definition");
    const terms = within(panel()).getAllByRole("term");
    expect(terms[0]).toHaveTextContent(`read as “${SUM.reading}”`);
    expect(terms[1]).toHaveTextContent(`read as “${HAT.reading}”`);
    expect(formulas(sum!)).toEqual(["a_1, a_2, \\dots, a_n", SUM.exampleLatex]);
    expect(within(sum!).getByText("Example")).toBeVisible();
    expect(within(hat!).getByText("prediction").tagName).toBe("STRONG");
    expect(within(hat!).queryByText("Example")).toBeNull();
  });

  it("renders nothing when there are no symbols", () => {
    const { container } = render(<SymbolsUsedHere notation={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

const PROBLEM: ProblemDetailDto = {
  kind: "function",
  runsIn: "judge",
  slug: "mean-squared-error",
  title: "Mean Squared Error",
  difficulty: "easy",
  tags: [],
  isPremium: false,
  statementMd: "Average the squared gaps.",
  starterCode: "",
  visualizationKey: null,
  functionName: "mean_squared_error",
  parameters: [],
  returns: { type: "float", description: "The loss." },
  publicTestCases: [],
  related: [],
  notation: [SUM, HAT],
  solved: false,
  prevSlug: null,
  nextSlug: null,
};

const LESSON: LessonDto = {
  courseSlug: "maths",
  courseTitle: "Maths",
  moduleSlug: "sums",
  moduleTitle: "Sums",
  slug: "summation",
  title: "Summation",
  summary: "Add things up.",
  bodyMd: "Text.",
  estimatedMinutes: 10,
  prerequisites: [],
  problems: [],
  labs: [],
  notation: [SUM, HAT],
  readings: [],
  completed: false,
  prev: null,
  next: null,
};

describe("where the symbols are explained", () => {
  // Catches: the problem page dropping the DTO's notation instead of explaining it.
  it("on a problem's statement panel", () => {
    render(<ProblemStatement problem={PROBLEM} solved={false} />);
    expect(formulas(panel().querySelector("summary")!)).toEqual([SUM.symbolLatex, HAT.symbolLatex]);
  });

  // Catches: the lesson reader dropping the panel, or still sending readers to the removed
  // notation page.
  it("near the top of a lesson, with no link to a notation page", () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(SESSION_QUERY_KEY, null);
    client.setQueryData(lessonQuery(LESSON.courseSlug, LESSON.slug, null).queryKey, LESSON);
    render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <LessonReader
            courseSlug={LESSON.courseSlug}
            lessonSlug={LESSON.slug}
            serverViewerId={null}
          />
        </ToastProvider>
      </QueryClientProvider>,
    );
    const header = screen.getByRole("heading", { level: 1, name: LESSON.title }).closest("header")!;
    expect(header).toContainElement(panel());
    expect(formulas(panel().querySelector("summary")!)).toEqual([SUM.symbolLatex, HAT.symbolLatex]);
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs.filter((h) => h?.startsWith("/notation"))).toEqual([]);
  });
});
