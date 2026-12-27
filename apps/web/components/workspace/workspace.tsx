"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ProblemDetailDto,
  ProblemSummaryDto,
  ProgrammingLanguage,
  SubmitResultDto,
} from "@tensordojo/shared";
import { CodeEditor, type CodeEditorProps } from "@/components/editor/code-editor";
import { NotesPanel } from "@/components/engagement/notes-panel";
import { isAuthRequired, starStateQuery, UNKNOWN_VIEWER } from "@/components/engagement/queries";
import { StarButton } from "@/components/engagement/star-button";
import { ChevronDownIcon } from "@/components/icons";
import { ResizableSplit } from "@/components/layout/resizable-split";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useSession } from "@/lib/session";
import { WorkspaceSkeleton } from "./workspace-skeleton";
import { MAX_CUSTOM_CASES, casesForRun, newCaseText, type CustomCase } from "./custom-cases";
import { browserExecutor, judgeExecutor } from "./executors";
import { ProblemStatement } from "./problem-statement";
import { problemDetailQuery } from "./queries";
import { ResultsPanel, VERDICT_BANNER_ID } from "./results-panel";
import { SubmissionsPanel } from "./submissions-panel";
import { ADD_CASE_BUTTON_ID, TestCasesPanel, customCaseInputId } from "./test-cases-panel";
import { useExecution, type Outcome } from "./use-execution";
import { usePythonRunner } from "./use-python-runner";
import { LanguagePicker, LANGUAGE_LABELS } from "./language-picker";
import { codeStorageKey, useSavedCode } from "./use-saved-code";
import { VERDICTS } from "./verdicts";

type ConsoleTab = "tests" | "results" | "submissions" | "notes";

const CONSOLE_BODY_ID = "workspace-console-body";

/**
 * Focuses an element after the current update has rendered. A frame, not an effect: Radix
 * mounts newly selected tab content one render later, and when nothing changes there is no
 * render at all.
 */
function focusSoon(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

/** What the live region says when a result arrives. */
function announce(outcome: Outcome): string {
  if (outcome.status === "idle") return "";
  if (outcome.status === "error") return `${outcome.error.title}. ${outcome.error.message}`;
  const { verdict, passed, total } = outcome.result;
  const what = outcome.mode === "run" ? "Run" : "Submission";
  const unsaved = outcome.status === "unsaved" ? ` ${outcome.error.title}.` : "";
  return `${what} finished: ${VERDICTS[verdict].label}, ${passed} of ${total} tests passed.${unsaved}`;
}

const subscribeToNothing = () => () => {};

/**
 * False on the server and during hydration, true after. The server never knows the session,
 * so anything that depends on it must render as "loading" until hydration is done: the header
 * often resolves the session before this segment hydrates, and a first client render that
 * differs from the server's markup makes React throw it away and remount the workspace.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}

/** Where Submit sends code instead of the problem's own endpoint, as a contest does. */
export interface SubmitTarget {
  /** Keep it stable (useCallback): a new function restarts the execution hooks. */
  /** `language` is set for a program problem, as the picker chose it. */
  submit: (code: string, language?: ProgrammingLanguage) => Promise<SubmitResultDto>;
  /** Why Submit is off right now (outside a contest's window, say), or null when it is on. */
  blockedReason: string | null;
}

interface WorkspaceProps {
  slug: string;
  /** Shown above the statement and the editor, such as a contest's timer. */
  banner?: ReactNode;
  submitTarget?: SubmitTarget;
  /**
   * Where the draft is kept, instead of with the problem's practice draft. A program problem
   * adds its language.
   */
  draftKey?: string;
  /** The contest editor's lock and what goes with it; left out on practice pages. */
  editor?: Pick<
    CodeEditorProps,
    "locked" | "clips" | "isProblemText" | "onBlockedInput" | "exitHint" | "autoFocus" | "focusRef"
  >;
}

/** The problem page's client side: statement, editor, console. */
export function Workspace({ slug, ...view }: WorkspaceProps) {
  const queryClient = useQueryClient();
  const { viewerId } = useSession();
  const query = problemDetailQuery(slug);
  // A problem's own page brings the problem as visitors see it, which is all a visitor needs. For
  // a learner it is asked for again, for their solved mark.
  const brought = queryClient.getQueryData(query.queryKey) !== undefined;
  const { data: problem, isError } = useQuery({
    ...query,
    enabled: viewerId === null ? !brought : viewerId !== undefined,
  });
  if (!problem && !isError) return <WorkspaceSkeleton />;
  if (!problem) {
    return (
      <div role="alert" className="flex flex-1 items-center justify-center p-8 text-fg-muted">
        This problem could not be loaded. Reload the page to try again.
      </div>
    );
  }
  return <WorkspaceView problem={problem} {...view} />;
}

function WorkspaceView({
  problem,
  banner,
  submitTarget,
  draftKey,
  editor,
}: Omit<WorkspaceProps, "slug"> & { problem: ProblemDetailDto }) {
  const { slug } = problem;
  const session = useSession();
  const hydrated = useHydrated();
  const sessionLoading = !hydrated || session.isLoading;
  const user = sessionLoading ? null : session.user;
  // When the session lookup failed we do not know who this is: let the API decide, since its
  // 401 is mapped to a sign-in prompt anyway.
  const mayCallApi = user !== null || (!sessionLoading && session.isError);
  const program = problem.kind === "program" ? problem : null;
  const [language, setLanguage] = useState<ProgrammingLanguage>(program?.languages[0] ?? "python");
  const contestKey = draftKey && program ? `${draftKey}:${language}` : draftKey;
  const { code, setCode, reset } = useSavedCode(
    contestKey ?? codeStorageKey(slug, program ? language : undefined),
    problem.kind === "program" ? (problem.starterCodes[language] ?? "") : problem.starterCode,
  );
  const queryClient = useQueryClient();
  const { runner, waiting: pythonStarting } = usePythonRunner();
  // A contest's code always goes to the judge.
  const inBrowser = problem.runsIn === "browser" && !submitTarget;
  const submitter = submitTarget?.submit;
  const visitor = session.viewerId === null;
  const executor = useMemo(
    () =>
      inBrowser
        ? browserExecutor(slug, runner, queryClient, visitor)
        : judgeExecutor(slug, submitter),
    [inBrowser, queryClient, runner, slug, submitter, visitor],
  );
  const { outcome, running, submitting, saving, solvedNow, run, submit, saveAgain } = useExecution(
    slug,
    executor,
  );
  const submitBlocked = submitTarget?.blockedReason ?? null;
  const parameterNames = useMemo(
    () => (problem.kind === "function" ? problem.parameters.map((p) => p.name) : []),
    [problem],
  );
  // Stars and notes follow Run's rule: when the session lookup failed, the API decides.
  const engagementViewer = sessionLoading
    ? undefined
    : (user?.id ?? (mayCallApi ? UNKNOWN_VIEWER : null));
  const starState = useQuery({
    ...starStateQuery(engagementViewer ?? "", slug),
    enabled: !!engagementViewer,
  });
  const starViewer = isAuthRequired(starState.error) ? null : engagementViewer;
  const summary: ProblemSummaryDto = {
    slug,
    title: problem.title,
    difficulty: problem.difficulty,
    tags: problem.tags.map((t) => t.slug),
    isPremium: problem.isPremium,
    solved: problem.solved || solvedNow,
  };

  const [customCases, setCustomCases] = useState<CustomCase[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState(problem.publicTestCases[0]?.id ?? "");
  const [tab, setTab] = useState<ConsoleTab>("tests");
  const [consoleOpen, setConsoleOpen] = useState(true);
  // The Notes tab (and its editor bundle) loads on first open, then stays mounted so switching
  // tabs keeps the editor's state and undo history.
  const [notesOpened, setNotesOpened] = useState(false);
  const [signInPromptOpen, setSignInPromptOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const nextCaseNumber = useRef(1);
  const lastAction = useRef<"run" | "submit">("run");

  const redirect = encodeURIComponent(`/problems/${slug}`);
  const signInHref = `/auth?redirect=${redirect}`;

  // A new result moves focus to its verdict, so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (outcome.seq > 0) document.getElementById(VERDICT_BANNER_ID)?.focus();
  }, [outcome.seq]);

  const showConsoleTab = (next: ConsoleTab) => {
    setTab(next);
    setConsoleOpen(true);
    if (next === "notes") setNotesOpened(true);
  };

  /** True when the visitor may call the API; otherwise explains why not. */
  const canExecute = (): boolean => {
    if (sessionLoading) return false;
    if (!mayCallApi) {
      setSignInPromptOpen(true);
      return false;
    }
    return true;
  };

  const changeCode = (next: string) => {
    // Python is a large download, so it starts with the first edit, not for every reader.
    if (inBrowser) runner.warmUp();
    setCode(next);
  };

  const handleRun = () => {
    // Running in the browser needs no account.
    if (submitting || !(inBrowser || canExecute())) return;
    const cases = casesForRun(customCases, parameterNames);
    if (!cases.ok) {
      showConsoleTab("tests");
      setSelectedCaseId(cases.invalidId);
      focusSoon(customCaseInputId(cases.invalidId));
      return;
    }
    lastAction.current = "run";
    showConsoleTab("results");
    if (program) void run({ code, language });
    else void run(cases.testCases ? { code, testCases: cases.testCases } : { code });
  };

  const handleSubmit = () => {
    if (submitting || submitBlocked !== null || !canExecute()) return;
    lastAction.current = "submit";
    showConsoleTab("results");
    void submit(code, program ? language : undefined);
  };

  const retry = () => {
    if (outcome.status === "unsaved") void saveAgain();
    else if (lastAction.current === "run") handleRun();
    else handleSubmit();
  };

  const addCase = () => {
    if (customCases.length >= MAX_CUSTOM_CASES) return;
    const id = `custom-${nextCaseNumber.current++}`;
    const text = newCaseText(customCases, problem.publicTestCases, parameterNames);
    setCustomCases((current) => [...current, { id, text }]);
    setSelectedCaseId(id);
    focusSoon(customCaseInputId(id));
  };

  const changeCase = (id: string, text: string) => {
    setCustomCases((current) => current.map((c) => (c.id === id ? { ...c, text } : c)));
  };

  const removeCase = (id: string) => {
    const index = customCases.findIndex((c) => c.id === id);
    const remaining = customCases.filter((c) => c.id !== id);
    setCustomCases(remaining);
    const neighbour = remaining[Math.max(0, index - 1)] ?? problem.publicTestCases.at(-1);
    setSelectedCaseId(neighbour?.id ?? "");
    focusSoon(ADD_CASE_BUTTON_ID);
  };

  let busyLabel: string | null = null;
  if (submitting || running) {
    if (pythonStarting) busyLabel = "Starting Python in your browser…";
    else if (saving) busyLabel = "Saving your result…";
    else busyLabel = submitting ? "Grading your submission…" : "Running your code…";
  }

  const editorPane = (
    <div className="flex h-full min-h-0 flex-col">
      <div
        role="group"
        aria-label="Code actions"
        className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2"
      >
        {program ? (
          <LanguagePicker languages={program.languages} value={language} onChange={setLanguage} />
        ) : (
          <span className="font-mono text-xs text-fg-subtle">{LANGUAGE_LABELS.python}</span>
        )}
        <Button variant="ghost" size="sm" onClick={() => setResetOpen(true)}>
          Reset
        </Button>
        <StarButton
          problem={summary}
          starred={starViewer ? starState.data?.starred : false}
          viewerId={starViewer}
        />
        <div className="ml-auto flex items-center gap-2">
          <Tooltip content="Ctrl+Enter (⌘+Enter on Mac)">
            {/* Stays enabled while running: pressing it again restarts the run. */}
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRun}
              disabled={(sessionLoading && !inBrowser) || submitting}
              aria-busy={running || undefined}
              aria-keyshortcuts="Control+Enter Meta+Enter"
            >
              {running ? <Spinner /> : null}
              Run
            </Button>
          </Tooltip>
          <Tooltip content="Ctrl+Shift+Enter (⌘+Shift+Enter on Mac)">
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={sessionLoading || submitBlocked !== null}
              title={submitBlocked ?? undefined}
              loading={submitting}
              aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
            >
              Submit
            </Button>
          </Tooltip>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <CodeEditor
          value={code}
          onChange={changeCode}
          onRun={handleRun}
          onSubmit={handleSubmit}
          ariaLabel="Solution code"
          language={program ? language : "python"}
          {...editor}
        />
      </div>

      <section
        aria-label="Console"
        className={cn(
          "flex shrink-0 flex-col border-t border-border bg-surface",
          consoleOpen && "h-[45%] min-h-44",
        )}
      >
        <Tabs
          value={tab}
          onValueChange={(value) => showConsoleTab(value as ConsoleTab)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex shrink-0 items-center gap-2 px-3">
            <TabsList
              aria-label="Console"
              className="flex-1 overflow-x-auto overflow-y-hidden border-b-0"
            >
              <TabsTrigger value="tests" onClick={() => setConsoleOpen(true)}>
                Test cases
              </TabsTrigger>
              <TabsTrigger value="results" onClick={() => setConsoleOpen(true)}>
                Results
              </TabsTrigger>
              <TabsTrigger value="submissions" onClick={() => setConsoleOpen(true)}>
                Submissions
              </TabsTrigger>
              <TabsTrigger value="notes" onClick={() => setConsoleOpen(true)}>
                Notes
              </TabsTrigger>
            </TabsList>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setConsoleOpen((open) => !open)}
              aria-expanded={consoleOpen}
              aria-controls={CONSOLE_BODY_ID}
              aria-label={consoleOpen ? "Hide console" : "Show console"}
            >
              <ChevronDownIcon
                className={cn("transition-transform", !consoleOpen && "rotate-180")}
              />
            </Button>
          </div>
          <div
            id={CONSOLE_BODY_ID}
            className={cn("min-h-0 flex-1 overflow-auto px-4 pb-4", !consoleOpen && "hidden")}
          >
            <TabsContent value="tests" className="pt-3">
              <TestCasesPanel
                program={program !== null}
                publicCases={problem.publicTestCases}
                customCases={customCases}
                parameterNames={parameterNames}
                selectedId={selectedCaseId}
                onSelect={setSelectedCaseId}
                onAdd={addCase}
                onChange={changeCase}
                onRemove={removeCase}
              />
            </TabsContent>
            <TabsContent value="results" className="pt-3">
              <ResultsPanel
                program={program !== null}
                outcome={outcome}
                busyLabel={busyLabel}
                onRetry={retry}
                signInHref={signInHref}
                place={
                  submitTarget || !engagementViewer
                    ? undefined
                    : { tags: summary.tags, viewerId: engagementViewer }
                }
              />
            </TabsContent>
            <TabsContent value="submissions" className="pt-3">
              <SubmissionsPanel
                slug={slug}
                mayFetch={mayCallApi}
                sessionLoading={sessionLoading}
                signInHref={signInHref}
              />
            </TabsContent>
            {notesOpened ? (
              <TabsContent value="notes" forceMount className="pt-3 data-[state=inactive]:hidden">
                <NotesPanel slug={slug} viewerId={engagementViewer} signInHref={signInHref} />
              </TabsContent>
            ) : null}
          </div>
        </Tabs>
      </section>
    </div>
  );

  return (
    <div data-full-height className="flex h-[calc(100dvh-4rem)] min-h-[30rem] flex-col">
      {banner}
      <ResizableSplit
        left={<ProblemStatement problem={problem} solved={problem.solved || solvedNow} />}
        right={editorPane}
        leftLabel="Statement"
        rightLabel="Code"
        storageKey="tensordojo:split:workspace"
        defaultSize={42}
        minPaneWidth={320}
        className="flex-1"
      />

      {/* The one place the verdict is spoken; the focused banner only carries a short name. */}
      <div role="status" className="sr-only">
        {/* Keyed so the same verdict twice in a row is announced twice. */}
        <p key={outcome.seq}>{announce(outcome)}</p>
      </div>

      <Dialog open={signInPromptOpen} onOpenChange={setSignInPromptOpen}>
        <DialogContent
          title={inBrowser ? "Sign in to submit your code" : "Sign in to run your code"}
          description={
            inBrowser
              ? "Submitting needs a free account, so your results and solved problems are kept. Running does not. Your code stays saved in this browser."
              : "Running and submitting need a free account, so your results and solved problems are kept. Your code stays saved in this browser."
          }
        >
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">Not now</Button>
            </DialogClose>
            <Link
              href={`/auth?mode=signup&redirect=${redirect}`}
              className={buttonClasses("secondary")}
            >
              Create an account
            </Link>
            <Link href={signInHref} className={buttonClasses("primary")}>
              Sign in
            </Link>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent
          title="Reset to the starter code?"
          description="Everything in the editor is replaced with the starter code. Your current code cannot be brought back."
        >
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">Keep my code</Button>
            </DialogClose>
            <Button
              variant="danger"
              onClick={() => {
                reset();
                setResetOpen(false);
              }}
            >
              Reset code
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
