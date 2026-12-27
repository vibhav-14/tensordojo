import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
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

  // Catches: a one-line $$...$$, which most lessons use, shown as small inline maths that runs off
  // a phone's screen; or maths inside a sentence broken out onto its own line.
  it.each([
    ["alone in a paragraph", "Text.\n\n$$\\frac{a}{b}$$\n\nMore.", 1],
    ["alone in a list item", "- $$\\frac{a}{b}$$", 1],
    ["in a sentence", "So $$x$$ holds.", 0],
    ["one dollar, alone in a paragraph", "$x$", 0],
  ])("shows one-line maths %s", (_where, source, displayed) => {
    const { container } = render(<Markdown>{source}</Markdown>);
    expect(container.querySelectorAll(".katex")).toHaveLength(1);
    expect(container.querySelectorAll(".katex-display")).toHaveLength(displayed);
  });

  // Catches: a wide formula that the keyboard cannot scroll, or a focus stop on every formula.
  it("makes a display formula focusable only while it is wider than its box", () => {
    const width = vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(500);
    const { unmount } = render(<Markdown>{"$$\\frac{a}{b}$$"}</Markdown>);
    expect(screen.getByRole("group", { name: "Formula" })).toHaveAttribute("tabindex", "0");
    unmount();
    width.mockReturnValue(0);
    render(<Markdown>{"$$\\frac{a}{b}$$"}</Markdown>);
    expect(screen.queryByRole("group")).toBeNull();
    width.mockRestore();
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
    expect(table.parentElement).toHaveAttribute("tabindex", "0");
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

  // Catches: a statement or study text making the reader's browser fetch an outside URL (a
  // tracking pixel) through a Markdown image.
  it("renders no Markdown images", () => {
    const { container } = render(<Markdown>{"![pixel](https://tracker.example/p.gif)"}</Markdown>);
    expect(container.querySelector("img")).toBeNull();
  });

  // Catches: a link scheme other than http, https or mailto (data:, vbscript:) surviving.
  it.each([
    ["https://example.org/a", "https://example.org/a"],
    ["mailto:team@example.org", "mailto:team@example.org"],
    ["/learn/course/lesson", "/learn/course/lesson"],
    ["#section", "#section"],
    ["data:text/html,hi", ""],
    ["vbscript:msgbox(1)", ""],
  ])("keeps only safe link targets: %s", (url, expected) => {
    render(<Markdown>{`[link](${url})`}</Markdown>);
    expect(screen.getByText("link").closest("a")?.getAttribute("href") ?? "").toBe(expected);
  });

  // Catches: a caller's components replacing the defaults instead of adding to them.
  it("adds caller components on top of the defaults", () => {
    const { container } = render(
      <Markdown components={{ h2: ({ children }) => <h2 id="custom">{children}</h2> }}>
        {"## Title\n\n```\nx\n```"}
      </Markdown>,
    );
    expect(container.querySelector("h2#custom")).toHaveTextContent("Title");
    expect(container.querySelector("pre")).toHaveAttribute("tabindex", "0");
  });

  // Catches: KaTeX's hard-coded red error colour, unreadable against the dark theme.
  it("shows maths KaTeX cannot parse in the theme's danger colour", () => {
    const { container } = render(<Markdown>{String.raw`$\frac{1}{$`}</Markdown>);
    const error = container.querySelector<HTMLElement>("[style*='color']");
    expect(error?.getAttribute("style")).toContain("var(--color-danger)");
  });
});
