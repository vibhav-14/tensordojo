import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchProblemOfTheDay } from "./queries";

const answer = (status: number, body: unknown) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(body, { status })),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fetchProblemOfTheDay", () => {
  // Catches: an empty catalogue (the API's 404) logged as an outage on every landing page view.
  it("hides the card without a warning when there is no problem to pick", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    answer(404, { status: "error", code: "NOT_FOUND", message: "No problem of the day yet" });
    expect(await fetchProblemOfTheDay()).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  // Catches: a real outage hidden from the server log.
  it("hides the card and logs a warning when the API fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    answer(500, { status: "error", code: "INTERNAL", message: "Internal server error" });
    expect(await fetchProblemOfTheDay()).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
  });
});
