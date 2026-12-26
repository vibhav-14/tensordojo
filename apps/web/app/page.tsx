import { Suspense } from "react";
import Link from "next/link";
import { CitySection } from "@/components/city/city-section";
import { TodaysProblem } from "@/components/engagement/potd-card";
import { CoursesSection } from "@/components/home/courses-section";
import { RunDemo } from "@/components/home/run-demo";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <>
      <section className="relative flex flex-col overflow-hidden bg-ground lg:min-h-[min(50rem,calc(100dvh-4rem))]">
        {/* Clicks beside the words reach the city behind them. */}
        <div className="pointer-events-none relative z-10 mx-auto w-full max-w-6xl px-4 pt-12 sm:px-6 lg:pt-20 lg:pb-10">
          <div className="flex max-w-xl flex-col items-start gap-6 [&_a]:pointer-events-auto">
            <h1 className="text-[clamp(2.6rem,6vw,5rem)] leading-none font-extrabold tracking-[-0.04em] text-balance">
              Learn machine learning one block at a time.
            </h1>
            <p className="max-w-[36ch] text-xl text-pretty text-fg-muted">
              Every block is a problem you solve in real code. Pass the tests and it lights up.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/problems">Start practising</Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/learn">Read a lesson</Link>
              </Button>
            </div>
            {/* Both stream in after the headline; if the API is down they are left out. */}
            <Suspense fallback={null}>
              <TodaysProblem />
            </Suspense>
          </div>
        </div>
        <div className="mt-auto">
          <Suspense fallback={<div className="h-[36rem] lg:h-36" />}>
            <CitySection />
          </Suspense>
        </div>
      </section>

      <section
        aria-labelledby="demo-heading"
        className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:py-28"
      >
        <div>
          <h2
            id="demo-heading"
            className="text-3xl font-extrabold tracking-[-0.03em] text-balance sm:text-5xl"
          >
            Write the function. The tests do the talking.
          </h2>
          <p className="mt-5 max-w-[44ch] text-lg text-pretty text-fg-muted">
            No setup. You write the piece yourself in the browser, run it, and see exactly which
            case broke.
          </p>
        </div>
        <RunDemo />
      </section>

      <Suspense fallback={null}>
        <CoursesSection />
      </Suspense>
    </>
  );
}
