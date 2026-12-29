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

/** The tests could not be fetched, so there is nothing to run the code against. */
export class TestsUnavailableError extends Error {
  override readonly name = "TestsUnavailableError";
}

/** A submission was checked in the browser, but saving its result failed; `save` tries again. */
export class NotSavedError extends Error {
  override readonly name = "NotSavedError";
  constructor(
    readonly result: RunResultDto,
    readonly save: () => Promise<SubmitResultDto>,
    cause: unknown,
  ) {
    super("the result was not saved", { cause });
  }
}

/**
 * Function problems in the learner's own browser; a submission's result is then saved. `visitor`:
 * nobody is signed in, so there is only Run, and it needs no API.
 */
export function browserExecutor(
  slug: string,
  runner: PythonRunner,
  queryClient: QueryClient,
  visitor: boolean,
): Executor {
  const testsQuery = practiceTestsQuery(slug, visitor);
  const siteTestsQuery = practiceTestsQuery(slug, true);
  // The API answers 409 once what this page holds is out of date; a retry then uses the new state.
  const refreshing = async <T>(request: Promise<T>): Promise<T> => {
    try {
      return await request;
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      queryClient.removeQueries({ queryKey: testsQuery.queryKey });
      await queryClient.invalidateQueries({ queryKey: problemDetailKey(slug) });
      throw new ProblemChangedError(error.message);
    }
  };
  const loadTests = async (options?: { retry: false }) => {
    try {
      return await refreshing(queryClient.fetchQuery({ ...testsQuery, ...options }));
    } catch (error) {
      // These two say what is wrong; anything else is the connection or our server.
      const known = error instanceof ApiError && [404, 429].includes(error.status);
      if (known || error instanceof ProblemChangedError) throw error;
      throw new TestsUnavailableError("the tests could not be fetched", { cause: error });
    }
  };

  return {
    async run({ code, testCases }, signal) {
      const customCases = testCases?.map(({ id, inputs }, i) => ({
        id: id ?? `custom-${i + 1}`,
        inputs: inputs as JsonValue,
      }));
      // Once, because there is another copy to go on with.
      const tests = await loadTests({ retry: false }).catch(async (error: unknown) => {
        // Trying code out must not need our server: the site itself holds the tests as well.
        if (!(error instanceof TestsUnavailableError)) throw error;
        const siteTests = await queryClient.fetchQuery(siteTestsQuery).catch(() => null);
        if (!siteTests) throw error;
        return siteTests;
      });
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
      const save = async (): Promise<SubmitResultDto> => {
        try {
          const path = `${problemPath(slug)}/practice`;
          const saved = await refreshing(
            apiFetch<PracticeSubmissionDto>(path, { method: "POST", body }),
          );
          return { ...result, ...saved };
        } catch (error) {
          // Checked against tests that are out of date, so the result says nothing.
          if (error instanceof ProblemChangedError) throw error;
          throw new NotSavedError(result, save, error);
        }
      };
      return save();
    },
  };
}
