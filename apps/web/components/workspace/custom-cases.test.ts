import { describe, expect, it } from "vitest";
import { casesForRun, newCaseText, parseCaseInputs } from "./custom-cases";

const PARAMS = ["y_true", "y_pred"];

describe("parseCaseInputs", () => {
  // Catches: a case the API would reject with 400 being sent anyway, or a vague error.
  it.each([
    ["broken JSON", '{"y_true": [1, 0],', /not valid JSON/],
    ["an array instead of an object", "[[1, 0], [1, 1]]", /JSON object with one key per parameter/],
    ["null", "null", /JSON object/],
    ["a missing key", '{"y_true": [1]}', /Missing "y_pred"\./],
    ["an extra key", '{"y_true": [1], "y_pred": [1], "y": 2}', /Unexpected "y"\./],
    ["a misspelt key", '{"y_true": [1], "ypred": [1]}', /Missing "y_pred"\. Unexpected "ypred"\./],
  ])("rejects %s with a message saying what to fix", (_label, text, message) => {
    const result = parseCaseInputs(text, PARAMS);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(message);
  });

  it("accepts an object whose keys are exactly the parameter names, in any order", () => {
    expect(parseCaseInputs('{"y_pred": [0.5], "y_true": [1]}', PARAMS)).toEqual({
      ok: true,
      inputs: { y_pred: [0.5], y_true: [1] },
    });
  });
});

describe("newCaseText", () => {
  const publicCases = [
    { id: "a", name: "first", inputs: { x: 1 } },
    { id: "b", name: "second", inputs: { x: [1, 2] } },
  ];

  // Catches: the new case starting empty, so the user has to rediscover the input shape.
  it("copies the last public case when there are no custom cases", () => {
    expect(JSON.parse(newCaseText([], publicCases, ["x"]))).toEqual({ x: [1, 2] });
  });

  it("copies the last custom case's text, even while it is invalid", () => {
    expect(newCaseText([{ id: "c1", text: '{"x": ' }], publicCases, ["x"])).toBe('{"x": ');
  });

  it("falls back to every parameter set to null", () => {
    expect(JSON.parse(newCaseText([], [], PARAMS))).toEqual({ y_true: null, y_pred: null });
  });
});

describe("casesForRun", () => {
  // Catches: Run sending an empty testCases array (which runs nothing) instead of the examples.
  it("sends no testCases when there are no custom cases", () => {
    expect(casesForRun([], ["x"])).toEqual({ ok: true, testCases: undefined });
  });

  it("sends only the custom cases, parsed", () => {
    expect(casesForRun([{ id: "c1", text: '{"x": 3}' }], ["x"])).toEqual({
      ok: true,
      testCases: [{ id: "c1", inputs: { x: 3 } }],
    });
  });

  it("names the first invalid case instead of sending anything", () => {
    const cases = [
      { id: "c1", text: '{"x": 3}' },
      { id: "c2", text: '{"z": 3}' },
    ];
    expect(casesForRun(cases, ["x"])).toEqual({ ok: false, invalidId: "c2" });
  });
});
