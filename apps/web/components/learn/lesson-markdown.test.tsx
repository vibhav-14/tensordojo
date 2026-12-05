import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { LabSummaryDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { isAccepted, parseCheckBlock, tableOfContents } from "./directives";
import { LessonMarkdown } from "./lesson-markdown";
import { MarkdownText } from "./markdown-text";

// The first import of a lab chunk can be slow while the whole suite runs in parallel.
const LOAD = { timeout: 5_000 };

const ACTIVATION: LabSummaryDto = {
  key: "activation-explorer",
  title: "Activation Explorer",
  summary: "Plot activations.",
  category: "functions",
};

const fence = (lang: string, body: string) => `\`\`\`${lang}\n${body}\n\`\`\``;

const CHOICE = fence(
  "check",
  [
    "question: 'Which set is $A \\cap B$ for $A = \\{1, 2\\}$, $B = \\{2, 3\\}$?'",
    "choices:",
    "  - '$\\{1, 2, 3\\}$'",
    "  - '$\\{2\\}$'",
    "answer: 1",
    "explanation: 'Only 2 is in both.'",
  ].join("\n"),
);

const FREE = fence(
  "check",
  [
    "question: 'Name the symbol for union.'",
    'answer: "cup"',
    'accept: ["set union", 7]',
    "explanation: 'It is written with a cup.'",
  ].join("\n"),
);

describe("lesson directives", () => {
  // Catches: a wrong answer reported as right (or the reverse), or the explanation withheld.
  it("judges a multiple-choice check, wrong then right, with the explanation", async () => {
    const user = userEvent.setup();
    render(<LessonMarkdown labs={[]}>{CHOICE}</LessonMarkdown>);
    const group = screen.getByRole("radiogroup");
    const status = screen.getByRole("status");

    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(status).toHaveTextContent("Pick an answer first.");

    await user.click(within(group).getAllByRole("radio")[0]!);
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(status).toHaveTextContent("Not quite.");
    expect(status).toHaveTextContent("Only 2 is in both.");

    // Picking again clears the verdict until the next check.
    await user.click(within(group).getAllByRole("radio")[1]!);
    expect(status).toBeEmptyDOMElement();
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(status).toHaveTextContent("Correct.");
    // The maths in the choices is typeset.
    expect(group.querySelector(".katex")).not.toBeNull();
  });

  // Catches: free-response matching that is case- or whitespace-sensitive, ignores `accept`,
  // or crashes on a non-string entry in it.
  it("accepts a free response by the answer or an accepted alternative", async () => {
    const user = userEvent.setup();
    render(<LessonMarkdown labs={[]}>{FREE}</LessonMarkdown>);
    const input = screen.getByRole("textbox", { name: "Your answer" });
    const status = screen.getByRole("status");

    await user.type(input, "cap");
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(status).toHaveTextContent("Not quite.");
    expect(status).not.toHaveTextContent("written with a cup");

    await user.clear(input);
    await user.type(input, "  Set   UNION ");
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(status).toHaveTextContent("Correct.");
    expect(status).toHaveTextContent("It is written with a cup.");

    await user.click(screen.getByRole("button", { name: "Show answer" }));
    expect(status).toHaveTextContent("Answer: cup");
  });

  // Catches: a lab block for an unknown or unlisted key crashing the page, and a listed one
  // not rendering its widget and full-page link.
  it("embeds a listed lab and notes an unavailable one", async () => {
    const body = [fence("lab", "key: activation-explorer"), fence("lab", "key: no-such-lab")].join(
      "\n\n",
    );
    render(<LessonMarkdown labs={[ACTIVATION]}>{body}</LessonMarkdown>);
    expect(screen.getByRole("link", { name: /Activation Explorer lab full page/ })).toHaveAttribute(
      "href",
      "/labs/activation-explorer",
    );
    expect(screen.getByText("This lab is unavailable right now.")).toBeInTheDocument();
    expect(
      await screen.findByRole("img", { name: /activation functions plotted/i }, LOAD),
    ).toBeInTheDocument();
  });

  // Catches: author HTML reaching the DOM through the lesson renderer, or a malformed check
  // block taking the page down.
  it("renders no raw HTML and notes a malformed check", () => {
    const body = ['<img src="x" onerror="alert(1)">', fence("check", "question: [unclosed")].join(
      "\n\n",
    );
    const { container } = render(<LessonMarkdown labs={[]}>{body}</LessonMarkdown>);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("This self-check could not be shown.")).toBeInTheDocument();
  });

  // Catches: a Markdown image making the reader's browser fetch an outside URL (a tracking
  // pixel) in a lesson body or in any short text rendered with MarkdownText.
  it("renders no Markdown images, in a lesson body or a short text", () => {
    const image = "Look: ![a pixel](https://evil.example/x.png)";
    const { container } = render(
      <>
        <LessonMarkdown labs={[]}>{image}</LessonMarkdown>
        <MarkdownText>{image}</MarkdownText>
        <MarkdownText inline>{image}</MarkdownText>
      </>,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.innerHTML).not.toContain("evil.example");
  });

  // Catches: a link with a protocol other than http, https or mailto (javascript:, data:, or
  // ones react-markdown's default lets through such as irc: and xmpp:) keeping its target.
  it("keeps only http, https, mailto and relative link targets", () => {
    const links = {
      web: "https://example.com/a?b=c:d",
      plain: "http://example.com",
      mail: "mailto:team@example.com",
      relative: "/learn/x",
      anchor: "#section-sets",
      script: "javascript:alert(1)",
      data: "data:text/html,hi",
      chat: "irc://irc.example.com/room",
      jabber: "xmpp:someone@example.com",
    };
    const body = Object.entries(links)
      .map(([name, url]) => `[${name}](${url})`)
      .join(" ");
    render(<LessonMarkdown labs={[]}>{body}</LessonMarkdown>);
    const href = (name: string) => screen.getByText(name).closest("a")?.getAttribute("href");
    for (const name of ["web", "plain", "mail", "relative", "anchor"] as const) {
      expect(href(name), name).toBe(links[name]);
    }
    for (const name of ["script", "data", "chat", "jabber"]) {
      expect(href(name) ?? "", name).toBe("");
    }
  });

  // Catches: table-of-contents links pointing at ids the headings do not carry.
  it("anchors h2 and h3 headings for the table of contents, skipping code", () => {
    const body =
      "## Sets\n\nText.\n\n```python\n## not a heading\n```\n\n### The $\\sum$ sign\n\n## Sets";
    const toc = tableOfContents(body);
    expect(toc.map((e) => [e.level, e.id])).toEqual([
      [2, "section-sets"],
      [3, "section-the-sign"],
      [2, "section-sets-2"],
    ]);
    render(<LessonMarkdown labs={[]}>{body}</LessonMarkdown>);
    const headings = screen.getAllByRole("heading");
    expect(headings.map((h) => h.id)).toEqual([
      "section-sets",
      "section-the-sign",
      "section-sets-2",
    ]);
  });

  // Catches: a heading such as "Lesson notation" taking the id the reader's own h1 or panels
  // carry, which would break their aria-labelledby and anchors.
  it("never gives a body heading an id the reader uses", () => {
    const toc = tableOfContents("## Lesson title\n\n## Lesson notation\n\n## Lesson practice");
    expect(toc.map((e) => e.id)).toEqual([
      "section-lesson-title",
      "section-lesson-notation",
      "section-lesson-practice",
    ]);
  });

  // Catches: underlined (setext) headings rendered without an anchor or missing from the table
  // of contents, a body h1 competing with the page title, or a thematic break under a list
  // taken for a heading.
  it("anchors setext headings and renders a body h1 as an h2", () => {
    const body = [
      "# Big idea",
      "",
      "Two line",
      "title",
      "=====",
      "",
      "Smaller",
      "-------",
      "",
      "- a list item",
      "---",
    ].join("\n");
    const toc = tableOfContents(body);
    expect(toc.map((e) => [e.level, e.text, e.id])).toEqual([
      [2, "Big idea", "section-big-idea"],
      [2, "Two line title", "section-two-line-title"],
      [2, "Smaller", "section-smaller"],
    ]);
    const { container } = render(<LessonMarkdown labs={[]}>{body}</LessonMarkdown>);
    expect(container.querySelector("h1")).toBeNull();
    expect([...container.querySelectorAll("h2")].map((h) => h.id)).toEqual(toc.map((e) => e.id));
    expect(container.querySelector("hr")).not.toBeNull();
  });
});

describe("check parsing", () => {
  // Catches: an out-of-range answer index accepted, which would make no choice right.
  it.each([
    ["an answer index past the choices", "choices: [a, b]\nanswer: 2"],
    ["a single choice", "choices: [a]\nanswer: 0"],
    ["a missing answer", ""],
  ])("rejects %s", (_, rest) => {
    expect(parseCheckBlock(`question: q\nexplanation: e\n${rest}`)).toBeNull();
  });

  it("ignores an accept that is not a list", () => {
    const question = parseCheckBlock('question: q\nexplanation: e\nanswer: "3"\naccept: three');
    expect(question).toMatchObject({ kind: "free", accept: [] });
    expect(isAccepted(" 3 ", question as Extract<typeof question, { kind: "free" }>)).toBe(true);
  });
});
