import { render, screen } from "@testing-library/react";
import type { CourseSummaryDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { CourseCards } from "./course-card";

const course = (lessonCount: number, completedCount: number): CourseSummaryDto => ({
  slug: "maths",
  title: "Maths",
  summary: "Numbers. And more numbers.",
  section: "learn",
  moduleCount: 1,
  lessonCount,
  estimatedMinutes: 30,
  completedCount,
  nextLesson:
    completedCount < lessonCount ? { courseSlug: "maths", slug: "sets", title: "Sets" } : null,
});

describe("CourseCards", () => {
  // Catches: progress shown to a visitor, read as "0 of n" of their own.
  it("shows a visitor the number of lessons and no progress", () => {
    render(<CourseCards courses={[course(3, 0)]} signedIn={false} withNextStep />);
    expect(screen.getByText(/^3 lessons, /)).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  // Catches: the next step pointing at the wrong place, or progress told only by colour.
  it.each([
    [0, "Start Maths", "/learn/maths/sets"],
    [2, "Continue Maths", "/learn/maths/sets"],
    [3, "Review Maths", "/learn/maths"],
  ])("after %i of 3 lessons offers '%s'", (completed, name, href) => {
    render(<CourseCards courses={[course(3, completed)]} signedIn withNextStep />);
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    expect(screen.getByRole("progressbar", { name: "Maths progress" })).toHaveAttribute(
      "aria-valuetext",
      `${completed} of 3 lessons done`,
    );
    expect(screen.getByText(new RegExp(`^${completed} of 3 lessons done, `))).toBeInTheDocument();
  });

  // Catches: "0 of 0 lessons done" on a course whose lessons are all being rewritten.
  it("claims no progress in a course without lessons", () => {
    render(<CourseCards courses={[course(0, 0)]} signedIn />);
    expect(screen.getByText(/^0 lessons, /)).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
