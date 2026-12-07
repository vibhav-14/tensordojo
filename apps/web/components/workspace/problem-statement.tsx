import Link from "next/link";
import type { ProblemDetailDto } from "@tensordojo/shared";
import { Badge, DifficultyBadge } from "@/components/ui/badge";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown/markdown";
import { SymbolsUsedHere } from "@/components/notation/symbols-used-here";
import { buttonClasses } from "@/components/ui/button";
import { ExploreCard } from "@/components/visualizations/explore-card";

function signature({ functionName, parameters, returns }: ProblemDetailDto): string {
  const params = parameters.map((p) => `${p.name}: ${p.type}`).join(", ");
  return `def ${functionName}(${params}) -> ${returns.type}:`;
}

function SectionHeading({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="text-sm font-semibold tracking-wide text-fg-muted uppercase">
      {children}
    </h2>
  );
}

/** The left pane: everything needed to understand the task, top to bottom. */
export function ProblemStatement({
  problem,
  solved,
}: {
  problem: ProblemDetailDto;
  solved: boolean;
}) {
  return (
    <article aria-labelledby="problem-title" className="flex flex-col gap-8 px-5 py-6 sm:px-6">
      <header className="flex flex-col gap-3">
        <h1 id="problem-title" className="text-2xl font-semibold tracking-tight text-balance">
          {problem.title}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <DifficultyBadge difficulty={problem.difficulty} />
          {problem.isPremium ? <Badge tone="accent">Pro</Badge> : null}
          {solved ? (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-accepted">
              <CheckIcon strokeWidth={2.5} />
              Solved
            </span>
          ) : null}
        </div>
        {problem.tags.length > 0 ? (
          <ul aria-label="Topics" className="flex flex-wrap gap-1.5">
            {problem.tags.map((tag) => (
              <li key={tag.slug}>
                <Badge>{tag.name}</Badge>
              </li>
            ))}
          </ul>
        ) : null}
      </header>

      <SymbolsUsedHere notation={problem.notation} />

      <Markdown>{problem.statementMd}</Markdown>

      <ExploreCard slug={problem.slug} visualizationKey={problem.visualizationKey} />

      <section aria-labelledby="signature-heading" className="flex flex-col gap-3">
        <SectionHeading id="signature-heading">Function signature</SectionHeading>
        <pre className="rounded-md border border-border bg-code px-4 py-3 font-mono text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
          <code>{signature(problem)}</code>
        </pre>
        <dl className="flex flex-col gap-3 text-sm">
          {problem.parameters.map((param) => (
            <div key={param.name} className="flex flex-col gap-1">
              <dt>
                <code className="font-mono font-semibold text-fg">{param.name}</code>{" "}
                <span className="font-mono text-xs text-fg-subtle">{param.type}</span>
              </dt>
              <dd className="text-fg-muted">
                {param.description}
                {param.example ? (
                  <span className="mt-1 block">
                    Example: <code className="font-mono text-fg">{param.example}</code>
                  </span>
                ) : null}
              </dd>
            </div>
          ))}
          <div className="flex flex-col gap-1">
            <dt>
              <span className="font-semibold text-fg">Returns</span>{" "}
              <span className="font-mono text-xs text-fg-subtle">{problem.returns.type}</span>
            </dt>
            <dd className="text-fg-muted">{problem.returns.description}</dd>
          </div>
        </dl>
      </section>

      {problem.related.length > 0 ? (
        <section aria-labelledby="related-heading" className="flex flex-col gap-3">
          <SectionHeading id="related-heading">Related problems</SectionHeading>
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
            {problem.related.map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/problems/${item.slug}`}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium transition-colors hover:bg-surface-2 hover:text-accent"
                >
                  {item.title}
                  <DifficultyBadge difficulty={item.difficulty} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {problem.prevSlug || problem.nextSlug ? (
        <nav aria-label="Other problems" className="flex justify-between gap-2">
          {problem.prevSlug ? (
            <Link
              href={`/problems/${problem.prevSlug}`}
              className={buttonClasses("secondary", "sm")}
            >
              <ChevronLeftIcon />
              Previous problem
            </Link>
          ) : (
            <span />
          )}
          {problem.nextSlug ? (
            <Link
              href={`/problems/${problem.nextSlug}`}
              className={buttonClasses("secondary", "sm")}
            >
              Next problem
              <ChevronRightIcon />
            </Link>
          ) : null}
        </nav>
      ) : null}
    </article>
  );
}
