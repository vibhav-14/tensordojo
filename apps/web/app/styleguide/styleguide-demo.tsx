"use client";

import { useState, type ReactNode } from "react";
import { Badge, DifficultyBadge, VerdictBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import { CodeEditor, EDITOR_EXIT_HINT } from "@/components/editor/code-editor";
import { Markdown } from "@/components/markdown/markdown";
import { ResizableSplit } from "@/components/layout/resizable-split";
import { ChevronDownIcon } from "@/components/icons";
import { VISUALIZATION_KEYS, getVisualization } from "@/components/visualizations/registry";

const SAMPLE_CODE = `import numpy as np


def softmax(x: np.ndarray) -> np.ndarray:
    """Row-wise softmax that does not overflow for large logits."""
    shifted = x - x.max(axis=-1, keepdims=True)
    exp = np.exp(shifted)
    return exp / exp.sum(axis=-1, keepdims=True)
`;

const SPLIT_SAMPLE_CODE = `# A second editor, to show that panes never remount
`;

const SAMPLE_STATEMENT = `## Numerically stable softmax

Given a 2-D array of logits $X \\in \\mathbb{R}^{n \\times k}$, return the softmax of each row:

$$
\\operatorname{softmax}(x)_i = \\frac{e^{x_i - m}}{\\sum_{j=1}^{k} e^{x_j - m}}, \\qquad m = \\max_j x_j
$$

Subtracting $m$ leaves the result unchanged but keeps \`np.exp\` from overflowing.

| Input | Expected |
| --- | --- |
| \`[[1, 2, 3]]\` | \`[[0.090, 0.245, 0.665]]\` |
| \`[[1000, 1000]]\` | \`[[0.5, 0.5]]\` |

\`\`\`python
softmax(np.array([[1.0, 2.0, 3.0]]))
\`\`\`

- Each output row must sum to 1.
- Do **not** use \`scipy.special.softmax\`.
`;

const swatches = [
  ["bg", "bg-bg"],
  ["surface", "bg-surface"],
  ["surface-2", "bg-surface-2"],
  ["border", "bg-border"],
  ["fg", "bg-fg"],
  ["fg-muted", "bg-fg-muted"],
  ["accent", "bg-accent"],
  ["danger", "bg-danger"],
  ["easy", "bg-easy"],
  ["medium", "bg-medium"],
  ["hard", "bg-hard"],
  ["accepted", "bg-accepted"],
  ["wrong", "bg-wrong"],
  ["error", "bg-error"],
  ["pending", "bg-pending"],
] as const;

const rows = [
  { title: "Numerically stable softmax", difficulty: "easy", verdict: "accepted" },
  { title: "Batch normalisation forward pass", difficulty: "medium", verdict: "wrong_answer" },
  { title: "2-D convolution with stride", difficulty: "hard", verdict: "pending" },
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`sg-${title}`} className="border-t border-border pt-8">
      <h2 id={`sg-${title}`} className="mb-5 text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function StyleguideDemo() {
  const toast = useToast();
  const [code, setCode] = useState(SAMPLE_CODE);
  const [splitCode, setSplitCode] = useState(SPLIT_SAMPLE_CODE);
  const [runs, setRuns] = useState(0);
  const [submits, setSubmits] = useState(0);
  const [page, setPage] = useState(3);

  return (
    <div className="mt-10 flex flex-col gap-12">
      <Section title="Colour tokens">
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {swatches.map(([name, swatch]) => (
            <li key={name} className="flex flex-col gap-1.5">
              <span className={`h-10 rounded-md border border-border ${swatch}`} />
              <span className="font-mono text-xs text-fg-muted">{name}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button loading>Running</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Form controls">
        <div className="grid max-w-xl gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Search
            <Input placeholder="softmax, attention…" />
          </label>
          <div className="flex flex-col gap-1.5 text-sm font-medium">
            <span>Difficulty</span>
            <Select
              aria-label="Difficulty"
              placeholder="Any difficulty"
              options={[
                { value: "easy", label: "Easy" },
                { value: "medium", label: "Medium" },
                { value: "hard", label: "Hard" },
              ]}
            />
          </div>
          <Checkbox label="Hide solved problems" defaultChecked />
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge>numpy</Badge>
            <Badge tone="accent">new</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <DifficultyBadge difficulty="easy" />
            <DifficultyBadge difficulty="medium" />
            <DifficultyBadge difficulty="hard" />
          </div>
          <div className="flex flex-wrap gap-2">
            <VerdictBadge verdict="accepted" />
            <VerdictBadge verdict="wrong_answer" />
            <VerdictBadge verdict="error" />
            <VerdictBadge verdict="pending" />
          </div>
        </div>
      </Section>

      <Section title="Tabs, card and table">
        <Tabs defaultValue="table">
          <TabsList aria-label="Demo views">
            <TabsTrigger value="table">Table</TabsTrigger>
            <TabsTrigger value="card">Card</TabsTrigger>
            <TabsTrigger value="empty">Empty state</TabsTrigger>
          </TabsList>
          <TabsContent value="table">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Problem</TableHead>
                  <TableHead>Difficulty</TableHead>
                  <TableHead>Last verdict</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.title}>
                    <TableCell className="font-medium">{row.title}</TableCell>
                    <TableCell>
                      <DifficultyBadge difficulty={row.difficulty} />
                    </TableCell>
                    <TableCell>
                      <VerdictBadge verdict={row.verdict} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={page} pageCount={9} onPageChange={setPage} className="mt-4" />
          </TabsContent>
          <TabsContent value="card">
            <Card className="max-w-sm">
              <CardHeader>
                <CardTitle>Linear regression by gradient descent</CardTitle>
                <CardDescription>Fit weights with plain NumPy, no autograd.</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <DifficultyBadge difficulty="medium" />
                <Button size="sm" variant="secondary">
                  Open
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="empty">
            <EmptyState
              title="No problems match"
              description="Try removing a filter or searching for a broader term."
              action={<Button variant="secondary">Clear filters</Button>}
            />
          </TabsContent>
        </Tabs>
      </Section>

      <Section title="Overlays and feedback">
        <div className="flex flex-wrap items-center gap-3">
          <Tooltip content="Runs your code against the example cases">
            <Button variant="secondary">Hover or focus me</Button>
          </Tooltip>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary">Open dialog</Button>
            </DialogTrigger>
            <DialogContent
              title="Reset your code?"
              description="Your editor will go back to the starter code. This cannot be undone."
            >
              <div className="flex justify-end gap-2">
                <DialogClose asChild>
                  <Button variant="ghost">Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="danger">Reset</Button>
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary">
                Menu <ChevronDownIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Sort by</DropdownMenuLabel>
              <DropdownMenuItem>Difficulty</DropdownMenuItem>
              <DropdownMenuItem>Newest</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled>Most solved</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="secondary"
            onClick={() =>
              toast({
                title: "Submission accepted",
                description: "12 of 12 cases passed.",
                tone: "success",
              })
            }
          >
            Show toast
          </Button>
          <Spinner label="Loading example" />
        </div>
        <div className="mt-6 flex max-w-sm flex-col gap-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-20 w-full" />
        </div>
      </Section>

      <Section title="Code editor">
        <p className="mb-3 text-sm text-fg-muted">
          <kbd className="font-mono">Ctrl/Cmd+Enter</kbd> runs,{" "}
          <kbd className="font-mono">Ctrl/Cmd+Shift+Enter</kbd> submits.
        </p>
        <div className="h-72 overflow-hidden rounded-lg border border-border">
          <CodeEditor
            value={code}
            onChange={setCode}
            onRun={() => setRuns((n) => n + 1)}
            onSubmit={() => setSubmits((n) => n + 1)}
            ariaLabel="Solution code"
          />
        </div>
        {/* Visible copy for sighted keyboard users; the editor already announces it to AT. */}
        <p className="mt-2 text-xs text-fg-subtle" aria-hidden="true">
          {EDITOR_EXIT_HINT}
        </p>
        <p className="mt-3 font-mono text-xs text-fg-muted" aria-live="polite">
          <span data-testid="run-count">Run handler fired {runs} times</span> ·{" "}
          <span data-testid="submit-count">Submit handler fired {submits} times</span>
        </p>
      </Section>

      <Section title="Markdown and maths">
        <Card>
          <CardContent>
            <Markdown>{SAMPLE_STATEMENT}</Markdown>
          </CardContent>
        </Card>
      </Section>

      <Section title="Visualisations">
        <p className="mb-4 max-w-2xl text-sm text-fg-muted">
          Every registered visualisation, including ones no problem or lesson uses yet. A problem
          names one with <code className="font-mono">visualization:</code> in its problem.yaml; each
          is also a lab, listed in <code className="font-mono">content/labs/labs.yaml</code>.
        </p>
        <div className="grid gap-6 lg:grid-cols-2">
          {VISUALIZATION_KEYS.map((key) => {
            const Visualization = getVisualization(key)!;
            return (
              <Card key={key}>
                <CardHeader>
                  <CardTitle className="font-mono text-sm">{key}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Visualization />
                </CardContent>
              </Card>
            );
          })}
        </div>
      </Section>

      <Section title="Resizable split">
        <div className="h-64 overflow-hidden rounded-lg border border-border">
          <ResizableSplit
            storageKey="styleguide-split"
            leftLabel="Statement"
            rightLabel="Editor"
            minPaneWidth={160}
            className="h-full"
            left={<div className="h-full p-4 text-sm text-fg-muted">Statement pane</div>}
            right={
              <CodeEditor value={splitCode} onChange={setSplitCode} ariaLabel="Split pane code" />
            }
          />
        </div>
      </Section>
    </div>
  );
}
