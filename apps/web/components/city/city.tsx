"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { hasWebGL2 } from "@/components/sims/stage/webgl";
import { DifficultyBadge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { subscribeTheme } from "@/lib/theme";
import { useViewerId } from "@/lib/use-viewer-id";
import type { CityHover, CityScene } from "./city-scene";
import { CityStill } from "./city-still";
import { LABEL_HEIGHT, layoutCity, project, VIEW } from "./layout";
import { cityQuery, type Tower } from "./towers";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Where a topic's problems are listed. The small topics have no list of their own. */
const topicHref = (tower: Tower) =>
  tower.tag === null ? "/problem-list" : `/problems?tag=${tower.tag}`;

/**
 * Every problem as a block, one tower per topic. A signed-in learner's solved problems are lit;
 * a visitor sees the whole catalogue in colour. The list of topics below it does by keyboard
 * and for screen readers what the picture does by pointer.
 */
export function City({ serverViewerId }: { serverViewerId: string | null | undefined }) {
  const viewerId = useViewerId(serverViewerId);
  const { data: towers } = useQuery({
    ...cityQuery(viewerId ?? null),
    enabled: viewerId !== undefined,
  });
  if (!towers || towers.length === 0) return null;
  // A new viewer is a new city: nothing of the last one's hover or lights carries over.
  return <CityView key={viewerId} towers={towers} signedIn={Boolean(viewerId)} />;
}

export function CityView({ towers, signedIn }: { towers: Tower[]; signedIn: boolean }) {
  const router = useRouter();
  const layout = useMemo(() => layoutCity(towers), [towers]);
  const stage = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const scene = useRef<CityScene>(null);
  const hoverRef = useRef<CityHover | null>(null);
  const [live, setLive] = useState(false);
  /** Counts scenes that ended, to give the labels back to the still picture. */
  const [ended, setEnded] = useState(0);
  const [hover, setHover] = useState<CityHover | null>(null);
  const [raised, setRaised] = useState<number | null>(null);

  useEffect(() => {
    const motion = window.matchMedia(REDUCED_MOTION);
    let current: CityScene | null = null;
    let cancelled = false;

    function stop() {
      current?.dispose();
      current = null;
      scene.current = null;
      setLive(false);
      setHover(null);
      setEnded((n) => n + 1);
    }

    async function startScene() {
      if (current || motion.matches || !hasWebGL2()) return;
      try {
        const { createCityScene } = await import("./city-scene");
        if (cancelled || current || motion.matches || !stage.current) return;
        current = createCityScene({
          stage: stage.current,
          labels: labels.current.filter((label) => label !== null),
          towers,
          layout,
          dim: signedIn,
          onHover: (next) => {
            hoverRef.current = next;
            setHover(next);
          },
          onPick: (picked, touch) => {
            // A finger cannot hover, so its first tap names the block and the second opens it.
            if (touch && hoverRef.current?.index !== picked.index) return;
            router.push(`/problems/${layout.blocks[picked.index]!.block.slug}`);
          },
          onLost: stop,
        });
        scene.current = current;
        setLive(true);
      } catch (error) {
        // The still picture is already there, so a failed download or a refused context costs
        // the visitor nothing they need.
        console.warn("the 3-D city did not start", error);
        stop();
      }
    }

    const onMotionChange = () => (motion.matches ? stop() : void startScene());
    motion.addEventListener("change", onMotionChange);
    const unsubscribe = subscribeTheme(() => current?.repaint());
    void startScene();
    return () => {
      cancelled = true;
      motion.removeEventListener("change", onMotionChange);
      unsubscribe();
      current?.dispose();
      scene.current = null;
      // The next scene may have other blocks, so an index into these means nothing to it.
      hoverRef.current = null;
      setHover(null);
      // Shows the still picture again, in case the next scene cannot start.
      setLive(false);
    };
  }, [towers, layout, signedIn, router]);

  function raise(tower: number | null) {
    setRaised(tower);
    scene.current?.raise(tower);
  }

  const total = layout.blocks.length;
  const solved = layout.blocks.filter(({ block }) => block.solved).length;
  const hovered = hover ? layout.blocks[hover.index]! : null;

  return (
    <>
      <div className="relative h-[26rem] lg:absolute lg:top-0 lg:right-0 lg:bottom-28 lg:h-auto lg:w-[64%]">
        {/* Everything in here is a picture; the topic list below says the same in words. */}
        <div ref={stage} aria-hidden="true" className="city-stage absolute inset-0">
          <div className={cn("transition-opacity duration-500", live && "opacity-0")}>
            <CityStill towers={towers} layout={layout} raised={raised} dim={signedIn} />
          </div>
          <div key={ended} className="pointer-events-none absolute inset-0 z-10">
            {towers.map((tower, i) => {
              const { x, z, top } = layout.towers[i]!;
              const [px, py] = project([x, top + LABEL_HEIGHT, z], layout.view);
              return (
                <span
                  key={tower.name}
                  ref={(element) => {
                    labels.current[i] = element;
                  }}
                  className="city-label absolute -translate-1/2 rounded-sm bg-bg px-2 py-0.5 text-sm font-semibold whitespace-nowrap text-fg"
                  style={{ "--x": px / VIEW.height, "--y": py / VIEW.height } as CSSProperties}
                >
                  {tower.name}
                </span>
              );
            })}
          </div>
          {hover && hovered ? (
            <div
              className="pointer-events-none absolute z-20 flex w-max max-w-60 -translate-x-1/2 -translate-y-[calc(100%+1rem)] flex-col items-start gap-1 rounded-md bg-bg px-3 py-2 text-sm shadow-lg"
              style={{ left: `clamp(7.5rem, ${hover.x}px, calc(100% - 7.5rem))`, top: hover.y }}
            >
              <span className="font-semibold text-fg">{hovered.block.title}</span>
              <span className="flex items-center gap-2 text-fg-muted">
                <DifficultyBadge difficulty={hovered.block.difficulty} />
                {signedIn && hovered.block.solved ? "Solved" : towers[hovered.tower]!.name}
              </span>
            </div>
          ) : null}
        </div>
      </div>
      <nav
        aria-label="Problems by topic"
        className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6"
      >
        <p className="mb-3 font-semibold text-fg">
          {signedIn ? `${solved} of ${total} blocks lit` : `${total} problems, one block each`}
        </p>
        <ul className="flex flex-wrap gap-2">
          {towers.map((tower, i) => (
            <li key={tower.name}>
              <Link
                href={topicHref(tower)}
                onPointerEnter={() => raise(i)}
                onPointerLeave={() => raise(null)}
                onFocus={() => raise(i)}
                onBlur={() => raise(null)}
                className="inline-flex min-h-10 items-center gap-2 rounded-md bg-bg px-3 text-sm font-medium text-fg hover:bg-surface-2"
              >
                <span
                  aria-hidden="true"
                  className="size-3 rounded-[3px]"
                  style={{ background: tower.color }}
                />
                {tower.name}
                <span className="text-fg-muted tabular-nums">
                  {signedIn ? `${tower.solved}/${tower.total}` : tower.total}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
