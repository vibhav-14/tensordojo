import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "./markdown";

describe("Markdown", () => {
  it("renders inline and display maths with KaTeX", () => {
    const { container } = render(
      <Markdown>{"Inline $x^2$ here.\n\n$$\n\\frac{a}{b}\n$$"}</Markdown>,
    );
    expect(container.querySelectorAll(".katex").length).toBe(2);
    expect(container.querySelector(".katex-display")).not.toBeNull();
    // KaTeX's MathML copy keeps the maths readable by screen readers.
    expect(container.querySelector("math")).not.toBeNull();
  });

  it("does not execute or render raw HTML from untrusted statements", () => {
    const { container } = render(
      <Markdown>
        {'Hello <script>window.__pwned = true</script> <img src=x onerror="alert(1)"> world'}
      </Markdown>,
    );
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[onerror]")).toBeNull();
    expect(container.textContent).toContain("Hello");
  });

  it("neutralises javascript: links but keeps safe ones", () => {
    render(
      <Markdown>{"[bad](javascript:alert(1)) and [good](https://example.org/docs)"}</Markdown>,
    );
    const bad = screen.getByText("bad").closest("a");
    expect(bad?.getAttribute("href") ?? "").not.toMatch(/javascript:/i);
    expect(screen.getByRole("link", { name: "good" })).toHaveAttribute(
      "href",
      "https://example.org/docs",
    );
  });

  it("neutralises a javascript: link hidden in KaTeX \\href", () => {
    const { container } = render(<Markdown>{"$\\href{javascript:alert(1)}{click}$"}</Markdown>);
    for (const link of container.querySelectorAll("a")) {
      expect(link.getAttribute("href") ?? "").not.toMatch(/javascript:/i);
    }
  });

  it("renders GitHub tables", () => {
    render(
      <Markdown>{"| Input | Output |\n| --- | --- |\n| `[1, 2]` | `[0.27, 0.73]` |"}</Markdown>,
    );
    const table = screen.getByRole("table");
    expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "Input",
      "Output",
    ]);
    expect(table).toHaveTextContent("[0.27, 0.73]");
    // A wide table must scroll in its own box, not stretch the statement pane.
    expect(table.parentElement).toHaveClass("table-scroll");
  });

  it("caps sizes in untrusted maths so a statement cannot draw a giant box", () => {
    const { container } = render(<Markdown>{String.raw`$\rule{500em}{500em}$`}</Markdown>);
    const rule = container.querySelector<HTMLElement>(".katex .rule");
    expect(rule?.style.borderRightWidth).toBe("10em");
  });

  // Catches: a code block too wide for its pane scrolling sideways with no keyboard way to do it.
  it("makes code blocks reachable by keyboard so they can be scrolled", () => {
    const { container } = render(<Markdown>{"```python\nx = 1\n```"}</Markdown>);
    const pre = container.querySelector("pre");
    expect(pre).toHaveAttribute("tabindex", "0");
    expect(pre?.querySelector("code")).toHaveTextContent("x = 1");
  });
});
