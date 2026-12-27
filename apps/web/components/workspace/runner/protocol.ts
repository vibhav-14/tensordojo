import type { JsonValue } from "@tensordojo/shared";
import type { CaseReply, LoadReply } from "./engine";

/** What the page asks a runner worker to do; it answers each in order with one reply. */
export type RunnerRequest =
  | { type: "reference"; code: string; functionName: string; inputs: JsonValue[] }
  | { type: "load"; code: string; functionName: string }
  | { type: "case"; inputs: JsonValue; expected: JsonValue; rtol: number; atol: number };

/** `ready` or `failed` comes once, unasked, when Python has started or could not. */
export type RunnerReply =
  | { type: "ready" }
  | { type: "failed"; message: string }
  | { type: "reference"; answers: JsonValue[] | null }
  | { type: "load"; result: LoadReply }
  | { type: "case"; result: CaseReply }
  | { type: "crashed"; message: string };
