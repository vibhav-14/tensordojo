import { expect, it } from "vitest";
import { VISUALIZATION_KEYS } from "@/components/visualizations/registry";
import { PICTURED_LABS } from "./lab-picture";

// Catches: a new lab shipping with an empty picture.
it("has a picture for every lab", () => {
  expect(PICTURED_LABS.toSorted()).toEqual(VISUALIZATION_KEYS.toSorted());
});
