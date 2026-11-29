import Link from "next/link";
import { headers } from "next/headers";
import { PotdCard } from "@/components/engagement/potd-card";
import { fetchProblemOfTheDay } from "@/components/engagement/queries";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DifficultyBadge, VerdictBadge } from "@/components/ui/badge";
import { CheckIcon } from "@/components/icons";

const points = [
  {
    title: "Implement, don't import",
    body: "Each problem asks you to write the piece yourself: a stable softmax, a convolution, a training step. Plain Python and NumPy, no framework doing the work for you.",
  },
  {
    title: "Feedback in seconds",
    body: "Run against the example cases while you work, then submit to the full hidden suite. You see which case failed and why, not just a red cross.",
  },
  {
    title: "Open source",
    body: "The problems, the judge and this site are public. Read how grading works, add a problem, or run the whole thing on your own machine.",
  },
];

/**
 * Rendered per request with the visitor's cookie forwarded, so the problem of the day carries
 * their solved tick. If the API is down or slow the card is simply left out.
 */
export default async function HomePage() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const potd = await fetchProblemOfTheDay(cookie);
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <section className="grid grid-cols-1 items-center gap-12 py-16 md:grid-cols-[1.05fr_1fr] md:py-24">
        <div className="flex flex-col items-start gap-6">
          <p className="font-mono text-xs tracking-widest text-accent uppercase">
            ML practice, from first principles
          </p>
          <h1 className="text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">
            Learn machine learning by building it, one function at a time.
          </h1>
          <p className="max-w-xl text-lg text-pretty text-fg-muted">
            TensorDojo gives you small, precise problems from the maths behind modern models. You
            write the code in the browser, and a judge checks it against test cases straight away.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/problems">Start practising</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <a href="#how-it-works">How it works</a>
            </Button>
          </div>
          {potd ? <PotdCard potd={potd} /> : null}
        </div>
        <SolveLoop />
      </section>

      <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-20 pb-20">
        <h2 id="how-heading" className="sr-only">
          How it works
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {points.map((point, index) => (
            <li key={point.title} className="rounded-lg border border-border p-5">
              <span className="font-mono text-xs text-fg-subtle">0{index + 1}</span>
              <h3 className="mt-2 font-semibold text-fg">{point.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">{point.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** A static picture of the read, write, run loop, built from the real UI components. */
function SolveLoop() {
  return (
    <figure aria-label="Example: solving a problem in TensorDojo" className="min-w-0">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <span className="truncate text-sm font-medium">Numerically stable softmax</span>
          <DifficultyBadge difficulty="easy" />
        </div>
        <pre className="overflow-x-auto bg-code px-4 py-4 font-mono text-[13px] leading-relaxed">
          <code>
            <span className="text-(--syntax-keyword)">def</span>{" "}
            <span className="text-(--syntax-function)">softmax</span>(x):{"\n"}
            {"    "}z = x - x.<span className="text-(--syntax-function)">max</span>(axis=
            <span className="text-(--syntax-number)">-1</span>, keepdims=
            <span className="text-(--syntax-constant)">True</span>){"\n"}
            {"    "}e = np.<span className="text-(--syntax-function)">exp</span>(z){"\n"}
            {"    "}
            <span className="text-(--syntax-keyword)">return</span> e / e.
            <span className="text-(--syntax-function)">sum</span>(axis=
            <span className="text-(--syntax-number)">-1</span>, keepdims=
            <span className="text-(--syntax-constant)">True</span>)
          </code>
        </pre>
        <div className="flex flex-col gap-2 border-t border-border px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <VerdictBadge verdict="accepted" />
            <span className="font-mono text-xs text-fg-muted">12 / 12 cases</span>
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-xs text-fg-muted">
            {["large logits", "batch of rows", "all equal", "negative inputs"].map((name) => (
              <li key={name} className="inline-flex items-center gap-1.5">
                <CheckIcon width={12} height={12} className="text-accepted" />
                {name}
              </li>
            ))}
          </ul>
        </div>
      </Card>
      <figcaption className="mt-3 text-center text-xs text-fg-subtle">
        Read the statement, write the function, run the cases.
      </figcaption>
    </figure>
  );
}
