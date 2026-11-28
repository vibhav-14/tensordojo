import type { PublicTestCaseDto, RunRequestDto } from "@tensordojo/shared";
import { formatValue } from "./format";

/** The API's limit on test cases per run. */
export const MAX_CUSTOM_CASES = 20;

export interface CustomCase {
  /** Stable for React keys and the API's case id; never shown. */
  id: string;
  text: string;
}

export type ParsedInputs =
  { ok: true; inputs: Record<string, unknown> } | { ok: false; error: string };

const quoteList = (names: string[]) => names.map((n) => `"${n}"`).join(", ");

/**
 * Checks a custom case's JSON the way the API will: a JSON object whose keys are exactly the
 * function's parameter names. The error says what to change.
 */
export function parseCaseInputs(text: string, parameterNames: string[]): ParsedInputs {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return {
      ok: false,
      error: "This is not valid JSON. Check for missing quotes, commas or brackets.",
    };
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return {
      ok: false,
      error: `Enter a JSON object with one key per parameter: ${quoteList(parameterNames)}.`,
    };
  }
  const keys = Object.keys(value);
  const missing = parameterNames.filter((name) => !keys.includes(name));
  const unexpected = keys.filter((key) => !parameterNames.includes(key));
  const problems = [
    missing.length > 0 ? `Missing ${quoteList(missing)}.` : "",
    unexpected.length > 0 ? `Unexpected ${quoteList(unexpected)}.` : "",
  ].filter(Boolean);
  if (problems.length > 0) {
    return {
      ok: false,
      error: `${problems.join(" ")} The keys must be exactly ${quoteList(parameterNames)}.`,
    };
  }
  return { ok: true, inputs: value as Record<string, unknown> };
}

/**
 * Starting text for a new custom case: a copy of the last case shown (custom or public), so
 * the shape is already right. With no cases at all, a skeleton with every parameter as null.
 */
export function newCaseText(
  customCases: CustomCase[],
  publicCases: PublicTestCaseDto[],
  parameterNames: string[],
): string {
  const lastCustom = customCases.at(-1);
  if (lastCustom) return lastCustom.text;
  const lastPublic = publicCases.at(-1);
  if (lastPublic) return formatValue(lastPublic.inputs);
  return formatValue(Object.fromEntries(parameterNames.map((name) => [name, null])));
}

export type RunCases =
  { ok: true; testCases: RunRequestDto["testCases"] } | { ok: false; invalidId: string };

/**
 * What Run sends: no `testCases` (the public cases) when there are no custom cases, otherwise
 * the custom cases only. Refuses while any custom case is invalid.
 */
export function casesForRun(customCases: CustomCase[], parameterNames: string[]): RunCases {
  if (customCases.length === 0) return { ok: true, testCases: undefined };
  const testCases: NonNullable<RunRequestDto["testCases"]> = [];
  for (const custom of customCases) {
    const parsed = parseCaseInputs(custom.text, parameterNames);
    if (!parsed.ok) return { ok: false, invalidId: custom.id };
    testCases.push({ id: custom.id, inputs: parsed.inputs });
  }
  return { ok: true, testCases };
}
