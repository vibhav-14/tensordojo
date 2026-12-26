import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BayesUpdater from "./bayes-updater";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

const described = (text: string) =>
  expect(screen.getByRole("img")).toHaveAccessibleDescription(expect.stringContaining(text));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const choose = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
const slide = (name: string, value: number) =>
  fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const cells = (table: RegExp, row: string) =>
  within(
    within(screen.getByRole("table", { name: table })).getByRole("row", {
      name: new RegExp(`^${row}`),
    }),
  )
    .getAllByRole("cell")
    .map((cell) => cell.textContent);

afterEach(() => {
  vi.useRealTimers();
});

describe("BayesUpdater", () => {
  // Catches: likelihoods read the wrong way round, or a posterior off the lesson's 10.2%.
  it("updates the fraud detector on a flag", () => {
    render(<BayesUpdater />);
    described("Prior belief: Fraud 0.5%, Legitimate 99.5%. No evidence yet");
    press("Flagged");
    described("The last piece had probability P(E) = 0.0443");
    described("Posterior belief: Fraud 10.2%, Legitimate 89.8%");
    expect(cells(/last update/i, "Fraud")).toEqual(["0.005", "0.9", "0.0045", "0.1016"]);
    expect(cells(/likelihood table/i, "Legitimate")).toEqual(["0.04", "0.96", "0.05", "0.95"]);
    expect(screen.getByText(/500 are fraud, and 450 of those show/)).toBeInTheDocument();
    expect(screen.getByText(/So 450 of the 4,430 cases/)).toBeInTheDocument();
  });

  // Catches: the second piece starting again from the prior. The lesson gets 0.61.
  it("carries the posterior into the next update and takes evidence back", () => {
    render(<BayesUpdater />);
    press("Flagged");
    press("Device mismatch");
    described("Evidence: 1 × Flagged, 1 × Device mismatch");
    described("Posterior belief: Fraud 61.3%");
    press("Take the last back");
    described("Posterior belief: Fraud 10.2%");
    press("Clear");
    described("No evidence yet");
  });

  // Catches: a slider that changes the prior but leaves the posterior from the old one.
  it("recomputes the posterior when the base rate changes", () => {
    render(<BayesUpdater />);
    press("Flagged");
    slide("Base rate of fraud", 0.2);
    described("Posterior belief: Fraud 84.9%");
  });

  // Catches: NaN beliefs when the evidence has probability 0 under every live hypothesis.
  it("refuses impossible evidence and recovers", () => {
    render(<BayesUpdater />);
    slide("Fraud that is flagged", 0);
    slide("Legitimate that is flagged", 0);
    press("Flagged");
    described("P(E) = 0 and Bayes' rule has nothing to divide by");
    expect(cells(/last update/i, "Fraud").at(-1)).toBe("none");
    press("Take the last back");
    described("No evidence yet");
  });

  // Catches: the click-rate table of the lesson, 0.233, 0.446 and 0.321, not reproduced.
  it("matches the lesson's click-rate example", () => {
    render(<BayesUpdater />);
    choose("Ad click rate");
    press("3 clicks in 20 views");
    described("Evidence: 3 × Click, 17 × No click");
    described("θ = 0.05 23.3%, θ = 0.10 44.6%, θ = 0.20 32.1%");
  });

  // Catches: dividing by zero when every weight is dragged to 0.
  it("asks for a prior when every weight is zero", () => {
    render(<BayesUpdater />);
    choose("Ad click rate");
    for (const rate of ["0.05", "0.10", "0.20"]) slide(`Prior weight of ${rate}`, 0);
    described("Give at least one hypothesis some prior weight to start");
  });

  // Catches: the grid disagreeing with the exact Beta(9, 5), mean 0.643, or evidence with zero
  // likelihood failing to rule a hypothesis out.
  it("tracks the beta posterior and rules out a coin that never lands heads", () => {
    render(<BayesUpdater />);
    choose("Unknown coin");
    slide("Prior a (heads)", 1);
    slide("Prior b (tails)", 1);
    press("Heads");
    expect(cells(/last update/i, "θ = 0.0")).toEqual(["0.0909", "0", "0", "0"]);
    slide("Prior a (heads)", 2);
    slide("Prior b (tails)", 2);
    press("7 heads in 10 flips");
    expect(screen.getByText(/becomes Beta\(9, 5\), with mean 0\.643/)).toBeInTheDocument();
    described("most on θ = 0.7");
  });

  // Catches: belief rounded to 0% or 100%, a certainty that a prior strictly between never reaches.
  it("never shows certainty that is not there", () => {
    render(<BayesUpdater />);
    press("Not flagged");
    press("Device match");
    described("Posterior belief: Fraud <0.1%, Legitimate >99.9%.");
    press("Clear");
    for (let i = 0; i < 6; i++) press("Device mismatch");
    described("Posterior belief: Fraud >99.9%, Legitimate <0.1%.");
    expect(cells(/last update/i, "Fraud").at(-1)).toBe(">0.9999");
    // Enough of it for floating point to round the belief to exactly 1.
    for (let i = 0; i < 20; i++) press("Device mismatch");
    described("Posterior belief: Fraud >99.9%, Legitimate <0.1%.");
    expect(cells(/last update/i, "Fraud").at(-1)).toBe(">0.9999");
    slide("Base rate of fraud", 1);
    described("Posterior belief: Fraud 100%, Legitimate 0%.");
  });

  // Catches: a flat prior, which the lesson sets, described as favouring the first value.
  it("describes a flat prior as flat, and a peak by its value", () => {
    render(<BayesUpdater />);
    choose("Unknown coin");
    slide("Prior a (heads)", 1);
    slide("Prior b (tails)", 1);
    described("Prior belief: spread evenly over all 11 values (9.1% each), with mean 0.500.");
    press("Heads");
    press("Tails");
    press("Tails");
    press("Heads");
    press("Tails");
    described("most on θ = 0.4 (");
  });

  // Catches: the outcome the update table explains shown only by a tinted column.
  it("names the last outcome in words", () => {
    render(<BayesUpdater />);
    choose("Ad click rate");
    press("No click");
    expect(screen.getByRole("table", { name: /last update.*: No click/i })).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /^No click\s*last used$/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Click" })).toBeInTheDocument();
  });

  // Catches: evidence from one question carried into another, where it means something else.
  it("clears the evidence when the question changes", () => {
    render(<BayesUpdater />);
    press("Flagged");
    choose("Unknown coin");
    described("No evidence yet");
  });

  // Catches: new evidence that a screen-reader user never hears, or a slider that speaks the
  // whole summary at every step.
  it("announces evidence but not slider steps", () => {
    vi.useFakeTimers();
    render(<BayesUpdater />);
    slide("Base rate of fraud", 0.1);
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toBeEmptyDOMElement();
    press("Flagged");
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toHaveTextContent("Posterior belief");
  });
});
