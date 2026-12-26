import { expect, it, vi } from "vitest";
import { createQualityGovernor } from "./quality";

// Catches: quality dropping on fast machines because of one hitch or a pause, or never dropping
// on slow ones.
it("lowers quality only while frames stay slow", () => {
  const lower = vi.fn();
  const governor = createQualityGovernor(lower);
  const frame = (seconds: number) => governor(seconds, 0.02);
  for (let i = 0; i < 200; i++) frame(1 / 60);
  frame(0.5);
  frame(20);
  // Slow motion: a frame every 80 ms because that is how often there is something new.
  for (let i = 0; i < 200; i++) governor(0.08, 0.08);
  for (let i = 0; i < 200; i++) frame(1 / 60);
  expect(lower).not.toHaveBeenCalled();
  for (let i = 0; i < 100; i++) frame(0.1);
  expect(lower).toHaveBeenCalledTimes(2);
});
