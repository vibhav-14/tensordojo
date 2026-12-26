"use client";

import { useEffect, useState } from "react";
import { SimClient } from "../engine/client";
import { connectSim } from "../engine/connect";
import type { BaseInputs, SimDefinition } from "../engine/model";

const FIRST_SEED = 1;

const wantsLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A running sim for as long as the component is mounted. It starts by itself unless the visitor
 * asked the system for less motion, and stops while the tab is hidden. `null` until mounted.
 */
export function useSimClient<I extends BaseInputs, K extends string>(
  key: string,
  definition: SimDefinition<I, K>,
): SimClient<I, K> | null {
  const [client, setClient] = useState<SimClient<I, K> | null>(null);
  useEffect(() => {
    const next = new SimClient(definition, connectSim<I, K>(key, FIRST_SEED), FIRST_SEED);
    setClient(next);

    let resume = !wantsLessMotion();
    const onVisibility = () => {
      if (document.hidden) {
        const { sample, playing } = next.getSnapshot();
        // Before the worker's first frame, `playing` does not show yet that it was told to play.
        if (sample) resume = playing;
        next.pause();
      } else if (resume) {
        next.play();
      }
    };
    // A tab opened in the background starts when it is first shown.
    if (!document.hidden) onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      next.dispose();
    };
  }, [key, definition]);
  return client;
}
