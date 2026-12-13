"use client";

import type { PublicTestCaseDto } from "@tensordojo/shared";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { MAX_CUSTOM_CASES, parseCaseInputs, type CustomCase } from "./custom-cases";
import { formatValue, stdinOf } from "./format";

export const ADD_CASE_BUTTON_ID = "workspace-add-case";
export const customCaseInputId = (id: string) => `workspace-case-${id}`;

interface TestCasesPanelProps {
  /** A program problem: cases are stdin, and custom cases are not offered. */
  program?: boolean;
  publicCases: PublicTestCaseDto[];
  customCases: CustomCase[];
  parameterNames: string[];
  selectedId: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onChange: (id: string, text: string) => void;
  onRemove: (id: string) => void;
}

const chipClasses =
  "rounded-md border border-border px-2.5 py-1 text-xs data-[state=active]:border-accent data-[state=active]:bg-accent-soft";

/**
 * The public cases (read-only) and the visitor's own cases (editable JSON, checked as they
 * type). When any custom case exists, Run uses only the custom cases.
 */
export function TestCasesPanel({
  program = false,
  publicCases,
  customCases,
  parameterNames,
  selectedId,
  onSelect,
  onAdd,
  onChange,
  onRemove,
}: TestCasesPanelProps) {
  const atLimit = customCases.length >= MAX_CUSTOM_CASES;
  const parsed = new Map(customCases.map((c) => [c.id, parseCaseInputs(c.text, parameterNames)]));

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-fg-muted">
        {program
          ? "Run feeds each example to your program on stdin and compares what it prints."
          : customCases.length > 0
            ? "Run uses your custom cases only. Remove them all to run the examples again."
            : "Run checks your code against these examples. Add your own cases to try other inputs."}
      </p>
      <Tabs value={selectedId} onValueChange={onSelect}>
        <div className="flex flex-wrap items-center gap-2">
          <TabsList aria-label="Test cases" className="flex-wrap gap-1.5 border-b-0">
            {publicCases.map((testCase, index) => (
              <TabsTrigger key={testCase.id} value={testCase.id} className={chipClasses}>
                Case {index + 1}
              </TabsTrigger>
            ))}
            {customCases.map((custom, index) => {
              const invalid = !parsed.get(custom.id)?.ok;
              return (
                <TabsTrigger
                  key={custom.id}
                  value={custom.id}
                  className={cn(chipClasses, invalid && "border-danger text-danger")}
                >
                  Custom {index + 1}
                  {invalid ? <span className="sr-only"> (has an error)</span> : null}
                </TabsTrigger>
              );
            })}
          </TabsList>
          {program ? null : (
            <Button
              id={ADD_CASE_BUTTON_ID}
              variant="ghost"
              size="sm"
              onClick={onAdd}
              disabled={atLimit}
            >
              + Add custom case
            </Button>
          )}
        </div>
        {atLimit && !program ? (
          <p className="mt-2 text-xs text-fg-muted">
            {MAX_CUSTOM_CASES} custom cases is the most one run can take.
          </p>
        ) : null}

        {publicCases.map((testCase, index) => (
          <TabsContent key={testCase.id} value={testCase.id} className="flex flex-col gap-2 pt-3">
            <p className="text-xs text-fg-muted">{testCase.name}</p>
            <pre
              aria-label={
                program ? `Input (stdin) for case ${index + 1}` : `Inputs for case ${index + 1}`
              }
              className="rounded-md border border-border bg-code px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]"
            >
              {program ? stdinOf(testCase.inputs) : formatValue(testCase.inputs)}
            </pre>
          </TabsContent>
        ))}

        {customCases.map((custom, index) => {
          const result = parsed.get(custom.id);
          const errorId = `${customCaseInputId(custom.id)}-error`;
          return (
            <TabsContent key={custom.id} value={custom.id} className="flex flex-col gap-2 pt-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={customCaseInputId(custom.id)} className="text-xs text-fg-muted">
                  Inputs for custom case {index + 1}, as a JSON object
                </label>
                <Button variant="ghost" size="sm" onClick={() => onRemove(custom.id)}>
                  Remove case
                </Button>
              </div>
              <textarea
                id={customCaseInputId(custom.id)}
                value={custom.text}
                onChange={(event) => onChange(custom.id, event.target.value)}
                spellCheck={false}
                rows={Math.min(10, Math.max(3, custom.text.split("\n").length))}
                aria-invalid={result?.ok === false}
                aria-describedby={result?.ok === false ? errorId : undefined}
                className={cn(
                  "w-full resize-y rounded-md border bg-code px-3 py-2 font-mono text-xs leading-relaxed text-fg",
                  result?.ok === false ? "border-danger" : "border-border",
                )}
              />
              {result && !result.ok ? (
                <p id={errorId} className="text-xs text-danger">
                  {result.error}
                </p>
              ) : null}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
