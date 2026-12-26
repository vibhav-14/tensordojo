import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeftIcon } from "@/components/icons";
import { SimView } from "@/components/sims/sim-view";
import { SIMS } from "@/components/sims/sims";

const findSim = (key: string) => SIMS.find((sim) => sim.key === key) ?? notFound();

export const generateStaticParams = () => SIMS.map(({ key }) => ({ key }));

export async function generateMetadata({ params }: PageProps<"/sims/[key]">): Promise<Metadata> {
  const { title, summary } = findSim((await params).key);
  return { title: `${title} simulation`, description: summary };
}

export default async function SimPage({ params }: PageProps<"/sims/[key]">) {
  const { key, title, summary, tryThis } = findSim((await params).key);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <Link
        href="/sims"
        className="inline-flex items-center gap-1 self-start rounded-sm text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeftIcon width={16} height={16} />
        All simulations
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">{summary}</p>
      </header>
      <SimView simKey={key} />
      <section aria-labelledby="try-this" className="flex flex-col gap-2">
        <h2 id="try-this" className="text-lg font-semibold">
          Try this
        </h2>
        <ul className="flex max-w-2xl list-disc flex-col gap-1.5 pl-5 text-fg-muted">
          {tryThis.map((experiment) => (
            <li key={experiment}>{experiment}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
