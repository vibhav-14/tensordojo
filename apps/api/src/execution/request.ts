// Checks shared by the routes that take a learner's code: sizes, nesting and the JSON body.
import { fail } from "@tensordojo/shared";
import type { Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";

const MAX_CODE_BYTES = 64 * 1024;
export const MAX_INPUTS_BYTES = 64 * 1024;
const MAX_INPUT_DEPTH = 32;
// Containers around an input value in a run body: the body, testCases, a case, its inputs.
const RUN_BODY_ENVELOPE_DEPTH = 4;
// Room for the largest valid body (code plus inputs, JSON-escaped); larger ones are not read.
const MAX_BODY_BYTES = 4 * (MAX_CODE_BYTES + MAX_INPUTS_BYTES);
const TOO_DEEP_MESSAGE = `inputs may nest at most ${MAX_INPUT_DEPTH} levels`;

export const byteLength = (s: string) => Buffer.byteLength(s, "utf8");

export const codeSchema = z
  .string()
  .min(1, "must not be empty")
  .refine((code) => byteLength(code) <= MAX_CODE_BYTES, `must be at most ${MAX_CODE_BYTES} bytes`);

/** True when `value` nests more than `limit` arrays/objects; iterative, so any depth is safe. */
function nestsDeeperThan(value: unknown, limit: number): boolean {
  const stack: [unknown, number][] = [[value, 0]];
  while (stack.length > 0) {
    const [item, depth] = stack.pop()!;
    if (typeof item !== "object" || item === null) continue;
    if (depth + 1 > limit) return true;
    for (const child of Object.values(item)) stack.push([child, depth + 1]);
  }
  return false;
}

export const limitBody = bodyLimit({
  maxSize: MAX_BODY_BYTES,
  onError: () => fail("Request body is too large", "VALIDATION", 413),
});

export const invalid = (detail: string) => fail(`Invalid request: ${detail}`, "VALIDATION", 400);

export async function parseBody<T>(c: Context, schema: z.ZodType<T>): Promise<T | Response> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return fail("Request body must be JSON", "VALIDATION", 400);
  }
  // Validation and JSON.stringify recurse, so deep nesting is refused before they see it; the
  // RangeError catch is the backstop for any recursion this pre-scan does not foresee.
  if (nestsDeeperThan(raw, MAX_INPUT_DEPTH + RUN_BODY_ENVELOPE_DEPTH)) {
    return invalid(TOO_DEEP_MESSAGE);
  }
  let parsed: z.ZodSafeParseResult<T>;
  try {
    parsed = schema.safeParse(raw);
  } catch (err) {
    if (err instanceof RangeError) return invalid(TOO_DEEP_MESSAGE);
    throw err;
  }
  if (!parsed.success) {
    return invalid(
      parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; "),
    );
  }
  return parsed.data;
}
