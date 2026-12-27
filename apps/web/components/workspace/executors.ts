import type { QueryClient } from "@tanstack/react-query";
import type {
  JsonValue,
  PracticeSubmissionDto,
  PracticeSubmissionRequestDto,
  ProgrammingLanguage,
  RunRequestDto,
  RunResultDto,
  SubmitResultDto,
} from "@tensordojo/shared";
import { ApiError, apiFetch } from "@/lib/api";
import { practiceTestsQuery, problemDetailKey, problemPath, runCode, submitCode } from "./queries";
import type { PythonRunner } from "./runner/python-runner";

/** What Run and Submit do; useExecution turns either answer into the results panel's state. */
export interface Executor {
  run(body: RunRequestDto, signal: AbortSignal): Promise<RunResultDto>;
  submit(code: string, language?: ProgrammingLanguage): Promise<SubmitResultDto>;
}

/** The problem moved to the judge, or its tests changed, while the page was open. */
export class ProblemChangedError extends Error {
  override readonly name = "ProblemChangedError";
}

/**
 * Everything on the judge. `submitter` replaces the problem's own submit endpoint (a contest
 * submits through its own).
 */
export function judgeExecutor(slug: string, submitter?: Executor["submit"]): Executor {
  return {
    run: (body, signal) => runCode(slug, body, signal),
    submit: submitter ?? ((code, language) => submitCode(slug, code, language)),
  };
}

/** Function problems in the learner's own browser; a submission's result is then saved. */
export function browserExecutor(
  slug: string,
  runner: PythonRunner,
  queryClient: QueryClient,
): Executor {
  // The API answers 409 once what this page holds is out of date; a retry then uses the new state.
  const refreshing = async <T>(request: Promise<T>): Promise<T> => {
    try {
      return await request;
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      queryClient.removeQueries({ queryKey: practiceTestsQuery(slug).queryKey });
      await queryClient.invalidateQueries({ queryKey: problemDetailKey(slug) });
      throw new ProblemChangedError(error.message);
    }
  };
  const loadTests = () => refreshing(queryClient.fetchQuery(practiceTestsQuery(slug)));

  return {
    async run({ code, testCases }, signal) {
      const customCases = testCases?.map(({ id, inputs }, i) => ({
        id: id ?? `custom-${i + 1}`,
        inputs: inputs as JsonValue,
      }));
      const tests = await loadTests();
      return runner.run({ code, tests, customCases, includeHidden: false }, signal);
    },
    async submit(code) {
      const tests = await loadTests();
      const result = await runner.run({ code, tests, includeHidden: true });
      const body: PracticeSubmissionRequestDto = {
        code,
        verdict: result.verdict,
        // The result lists the cases in the same order, hidden ones under other names.
        cases: result.cases.map(({ status, runtimeMs }, i) => ({
          id: tests.cases[i]!.id,
          status,
          runtimeMs,
        })),
      };
      const saved = await refreshing(
        apiFetch<PracticeSubmissionDto>(`${problemPath(slug)}/practice`, { method: "POST", body }),
      );
      return { ...result, ...saved };
    },
  };
}
