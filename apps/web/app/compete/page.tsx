import type { Metadata } from "next";
import { contestArt } from "@/components/art/course-art";
import { Cover } from "@/components/art/cover";
import { ContestList } from "@/components/contests/contest-list";

export const metadata: Metadata = {
  title: "Compete",
  description: "Timed TensorDojo contests with a live ICPC-style scoreboard.",
};

/** The list is live, so the browser asks for it: nothing of it is in the built page. */
export default function CompetePage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6">
      <Cover art={contestArt}>
        <h1 className="text-4xl leading-none font-extrabold tracking-[-0.03em] sm:text-5xl">
          Compete
        </h1>
        <p className="max-w-[60ch] text-lg leading-snug text-pretty">
          Timed rounds over a fresh set of problems. Register before the start, solve as many as you
          can, and watch the live scoreboard: fewer wrong tries and faster answers rank higher.
        </p>
      </Cover>
      <ContestList />
    </div>
  );
}
