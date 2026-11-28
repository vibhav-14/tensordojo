import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CaseResultDto, RunResultDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { ResultsPanel } from "./results-panel";

const LONG = 256 * 1024;

function failedCase(overrides: Partial<CaseResultDto>): CaseResultDto {
  return {
    id: "test-1",
    name: "big case",
    status: "failed",
    inputs: { x: 1 },
    actual: 0,
    expected: 1,
    stdout: "",
    error: null,
    runtimeMs: 5,
    hidden: false,
    ...overrides,
  };
}

function renderResult(testCase: CaseResultDto, stderr = "") {
  const result: RunResultDto = {
    verdict: "wrong_answer",
    passed: 0,
    total: 1,
    runtimeMs: 5,
    cases: [testCase],
    stderr,
  };
  return render(
    <ResultsPanel
      outcome={{ status: "result", mode: "run", result, seq: 1 }}
      busyLabel={null}
      onRetry={() => {}}
      signInHref="/auth"
    />,
  );
}

describe("ResultsPanel with oversized output", () => {
  // Catches: a huge result (a print in a loop, a 256 KB array) freezing the tab.
  it("caps each block and highlights nothing per element past a few hundred values", async () => {
    const expected = Array.from({ length: 40_000 }, (_, i) => i + 0.5);
    const actual = expected.map((v, i) => (i % 2 === 0 ? v : v + 1));
    const { container } = renderResult(
      failedCase({ expected, actual, stdout: "x".repeat(LONG), error: "E".repeat(LONG) }),
      "S".repeat(LONG),
    );

    expect(container.textContent!.length).toBeLessThan(80_000);
    expect(container.querySelectorAll("pre span").length).toBe(0);
    expect(screen.getByText(/^Differs at 20,000 indices: 1, 3, 5/)).toBeVisible();
    expect(screen.getAllByRole("button", { name: /Show full output/ }).length).toBe(5);

    const stdout = screen.getByLabelText("Printed output");
    const toggle = within(stdout.parentElement!).getByRole("button", { name: /Show full output/ });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(stdout.textContent).toHaveLength(LONG);
  });

  // Catches: a nested result deep enough to overflow the stack crashing the page.
  it("renders a 10,000-level nested value without throwing", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 10_000; i++) deep = [deep];
    renderResult(failedCase({ actual: deep, expected: [[1]] }));
    expect(screen.getByLabelText("Your output")).toHaveTextContent("[…]");
  });

  it("still marks the differing values in a short array", () => {
    renderResult(failedCase({ expected: [1, 2, 3], actual: [1, 9, 3] }));
    expect(screen.getByText("Differs at index 1")).toBeVisible();
    expect(screen.getByText("9")).toHaveClass("text-wrong");
  });
});
