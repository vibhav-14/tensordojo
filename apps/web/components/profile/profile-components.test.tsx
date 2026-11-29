import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { ActivityHeatmap } from "./activity-heatmap";
import { UsernameForm } from "./username-form";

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
});

function renderForm(initialUsername: string | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <UsernameForm initialUsername={initialUsername} />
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
