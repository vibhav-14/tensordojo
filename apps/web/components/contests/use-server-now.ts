"use client";

import { useEffect, useState } from "react";

const TICK_MS = 1000;

/**
 * The server's time, ticking once a second. `serverTime` is what the API last said the time
 * was; the visitor's clock only measures how long ago that was, so a wrong system clock does
 * not move a countdown. The first render returns `serverTime` itself, matching the server's
 * markup.
 */
export function useServerNow(serverTime: string): number {
  const [now, setNow] = useState(() => Date.parse(serverTime));
  useEffect(() => {
    const offset = Date.parse(serverTime) - Date.now();
    const tick = () => setNow(Date.now() + offset);
    tick();
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [serverTime]);
  return now;
}
