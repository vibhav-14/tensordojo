import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DifficultyBadge, VerdictBadge, type Difficulty, type Verdict } from "./badge";

// The badges must carry their meaning in text, not colour alone, for sighted and AT users.
describe("DifficultyBadge", () => {
  it.each<[Difficulty, string]>([
    ["easy", "Easy"],
    ["medium", "Medium"],
    ["hard", "Hard"],
  ])("%s shows its label and has an accessible name", (difficulty, label) => {
    render(<DifficultyBadge difficulty={difficulty} />);
    expect(screen.getByRole("img", { name: `Difficulty: ${label}` })).toHaveTextContent(label);
  });
});

describe("VerdictBadge", () => {
  it.each<[Verdict, string]>([
    ["accepted", "Accepted"],
    ["wrong_answer", "Wrong answer"],
    ["error", "Error"],
    ["pending", "Pending"],
  ])("%s shows its label and has an accessible name", (verdict, label) => {
    render(<VerdictBadge verdict={verdict} />);
    expect(screen.getByRole("img", { name: `Verdict: ${label}` })).toHaveTextContent(label);
  });
});
