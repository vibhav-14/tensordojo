import { expect, it } from "vitest";
import * as worker from "./index.js";

// Catches: a Worker that passes its tests and its build, and then does not start.
it("exports nothing but the Worker", () => {
  expect(Object.keys(worker)).toEqual(["default"]);
});
