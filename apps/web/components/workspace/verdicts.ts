import type { SubmissionVerdict } from "@tensordojo/shared";
import type { Verdict } from "@/components/ui/badge";

interface VerdictInfo {
  /** The judge's specific outcome, shown next to the badge when the badge says only "Error". */
  label: string;
  badge: Verdict;
}

export const VERDICTS: Record<SubmissionVerdict, VerdictInfo> = {
  accepted: { label: "Accepted", badge: "accepted" },
  wrong_answer: { label: "Wrong answer", badge: "wrong_answer" },
  runtime_error: { label: "Runtime error", badge: "error" },
  time_limit_exceeded: { label: "Time limit exceeded", badge: "error" },
  memory_limit_exceeded: { label: "Memory limit exceeded", badge: "error" },
  compile_error: { label: "Compile error", badge: "error" },
  internal_error: { label: "Judge error", badge: "error" },
};

/** True when the badge alone would hide which error it was. */
export const needsDetailLabel = (verdict: SubmissionVerdict) => VERDICTS[verdict].badge === "error";

export const formatRuntime = (ms: number) => `${Math.round(ms)} ms`;
