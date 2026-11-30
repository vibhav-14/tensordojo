import type { LeaderboardEntryDto, PublicProfileDto } from "@tensordojo/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { ActivityHeatmap } from "./activity-heatmap";
import { LeaderboardTable } from "./leaderboard-table";
import { ProfileView } from "./profile-view";
import { UsernameForm } from "./username-form";

// A right-to-left override in a name would reverse the text that follows it.
const SNEAKY_NAME = "Ada‮evil";
const GRIN = "\u{1F600}";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ActivityHeatmap", () => {
  const today = "2026-03-12";

  // Catches: a grid with no single tab stop, cells without readable labels, or arrow keys
  // that do not move focus the way the grid is drawn.
  it("is one tab stop, labelled per cell, and navigable with arrow keys", async () => {
    const user = userEvent.setup();
    render(
      <ActivityHeatmap
        activity={[
          { date: today, submissions: 3, accepted: 2 },
          { date: "2026-03-05", submissions: 1, accepted: 0 },
        ]}
        today={today}
      />,
    );
    const grid = screen.getByRole("grid", { name: /4 submissions in the last year/ });
    expect(screen.getAllByRole("gridcell")).toHaveLength(365);
    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1);

    await user.tab();
    const todayCell = screen.getByRole("gridcell", {
      name: "3 submissions, 2 accepted on 12 March 2026",
    });
    expect(todayCell).toHaveFocus();

    await user.keyboard("{ArrowLeft}");
    expect(
      screen.getByRole("gridcell", { name: "1 submission, 0 accepted on 5 March 2026" }),
    ).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("gridcell", { name: "No submissions on 4 March 2026" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("gridcell", { name: "No submissions on 11 March 2026" })).toHaveFocus();
  });

  // Catches: sighted mouse and keyboard users having no way to read a day's counts, which
  // only screen readers got through the cell labels.
  it("shows the focused or hovered day's counts as visible text", async () => {
    const user = userEvent.setup();
    render(
      <ActivityHeatmap activity={[{ date: today, submissions: 3, accepted: 2 }]} today={today} />,
    );
    const caption = screen.getByTestId("heatmap-caption");
    expect(caption).toHaveTextContent("3 submissions in the last year");
    await user.tab();
    expect(caption).toHaveTextContent("3 submissions, 2 accepted on 12 March 2026");
    await user.hover(screen.getByRole("gridcell", { name: "No submissions on 5 March 2026" }));
    expect(caption).toHaveTextContent("No submissions on 5 March 2026");
  });
});

describe("ProfileView", () => {
  const profile: PublicProfileDto = {
    username: "ada",
    name: `${GRIN} ${SNEAKY_NAME}`,
    joinedAt: "2026-03-01T10:00:00.000Z",
    stats: {
      solved: { easy: 1, medium: 0, hard: 0, total: 1 },
      available: { easy: 6, medium: 4, hard: 0, total: 10 },
      submissions: 0,
      acceptedSubmissions: 0,
      currentStreakDays: 0,
      longestStreakDays: 0,
    },
    activity: [],
    recentSolves: [],
  };

  // Catches: a bidi override in someone's name reordering the page around it, or the avatar
  // showing half an emoji.
  it("isolates the name, strips format characters and keeps the initial whole", () => {
    render(<ProfileView profile={profile} today="2026-03-12" />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe(`${GRIN} Adaevil`);
    expect(heading.querySelector("bdi")).not.toBeNull();
    expect(screen.getByTestId("profile-initial").textContent).toBe(GRIN);
    expect(screen.getByText("@ada")).toBeInTheDocument();
  });
});

describe("LeaderboardTable", () => {
  const viewer: LeaderboardEntryDto = {
    rank: 7,
    username: "ada",
    name: SNEAKY_NAME,
    solved: 3,
    lastSolvedAt: "2026-03-10T12:00:00.000Z",
  };

  // Catches: names able to reorder their row, or the viewer's own row missing on a page with
  // no rows (past the end).
  it("isolates names and pins the viewer's row on a page past the end", () => {
    render(
      <LeaderboardTable
        board={{ items: [], page: 3, pageSize: 50, total: 60, viewer }}
        now={new Date("2026-03-12T12:00:00Z")}
      />,
    );
    const row = screen.getByRole("row", { name: /@ada/ });
    expect(row).toHaveTextContent("#7");
    expect(row).toHaveTextContent("Adaevil");
    expect(row).toHaveTextContent("You");
    expect(row.querySelector("bdi")).not.toBeNull();
  });
});

function renderForm(initialUsername: string | null, name = "Ada Learner") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <UsernameForm initialUsername={initialUsername} name={name} />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

function stubApi(respond: (body: { username: string }) => Response) {
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
    respond(JSON.parse(String(init?.body)) as { username: string }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("UsernameForm", () => {
  // Catches: people choosing a username without knowing what it makes public.
  it("says what becomes public and shows the display name", () => {
    stubApi(() => Response.json({}));
    renderForm(null, SNEAKY_NAME);
    expect(screen.getByText(/display name, the month you joined/)).toBeInTheDocument();
    expect(screen.getByTestId("display-name").textContent).toBe("Adaevil");
  });

  // Catches: rule violations reaching the API, or the error not tied to the field.
  it("shows rule errors while typing and keeps the button off", async () => {
    const user = userEvent.setup();
    const fetchMock = stubApi(() => Response.json({}));
    renderForm(null);
    const input = screen.getByLabelText("Username");

    await user.type(input, "a--b");
    expect(screen.getByRole("alert")).toHaveTextContent("Hyphens cannot come two in a row.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Choose username" })).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // Catches: a taken name failing silently, or a success not showing the profile link.
  it("shows the server's answer inline, then the profile URL once saved", async () => {
    const user = userEvent.setup();
    stubApi(({ username }) =>
      username === "taken-name"
        ? Response.json(
            { status: "error", code: "VALIDATION", message: "That username is taken." },
            { status: 409 },
          )
        : Response.json({ status: "success", data: { username } }),
    );
    renderForm(null);
    const input = screen.getByLabelText("Username");
    const button = screen.getByRole("button", { name: "Choose username" });

    await user.type(input, "Taken-Name");
    await user.click(button);
    expect(await screen.findByText("That username is taken.")).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, "free-name");
    await user.click(button);
    expect(await screen.findByRole("link", { name: "/profiles/free-name" })).toHaveAttribute(
      "href",
      "/profiles/free-name",
    );
    expect(screen.getByRole("button", { name: "Change username" })).toBeDisabled();
  });
});
