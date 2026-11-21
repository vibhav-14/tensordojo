"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, readTheme, subscribeTheme, type Theme } from "@/lib/theme";
import { MoonIcon, SunIcon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";

// The server cannot know the theme; the icons are switched by CSS so nothing flashes, and the
// label settles on the real value right after hydration.
const serverTheme = (): Theme => "dark";

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, serverTheme);
  const next: Theme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={() => applyTheme(next)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className={buttonClasses("ghost", "icon")}
    >
      <SunIcon className="theme-icon-dark" width={18} height={18} />
      <MoonIcon className="theme-icon-light" width={18} height={18} />
    </button>
  );
}
