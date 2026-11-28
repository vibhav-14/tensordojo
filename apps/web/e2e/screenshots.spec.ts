import { fileURLToPath } from "node:url";
import { test } from "./fixtures";

// Review artefacts for humans, not visual-regression baselines; the folder is gitignored.
const outDir = fileURLToPath(new URL("./__screenshots__/", import.meta.url));

const shots = [
  { name: "home-dark-1280", path: "/", theme: "dark", width: 1280 },
  { name: "home-light-1280", path: "/", theme: "light", width: 1280 },
  { name: "styleguide-dark-1280", path: "/styleguide", theme: "dark", width: 1280 },
  { name: "styleguide-light-1280", path: "/styleguide", theme: "light", width: 1280 },
  { name: "home-dark-360", path: "/", theme: "dark", width: 360 },
] as const;

for (const shot of shots) {
  test(`screenshot ${shot.name}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("tensordojo-theme", t), shot.theme);
    await page.setViewportSize({ width: shot.width, height: 800 });
    await page.goto(shot.path);
    await page.evaluate(() => document.fonts.ready);
    // A fullPage capture briefly resizes the viewport, and CodeMirror re-measures off-screen
    // editors wrongly when that happens. Make the viewport as tall as the page instead, so every
    // editor is really on screen, and wait until each has measured its line heights.
    const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: shot.width, height: pageHeight });
    for (const editor of await page.locator(".cm-editor").all()) {
      await editor.evaluate(
        (el) =>
          new Promise<void>((resolve) => {
            const check = () => {
              const rows = [...el.querySelectorAll(".cm-lineNumbers .cm-gutterElement")]
                .map((row) => row.getBoundingClientRect().height)
                .filter((height) => height > 0);
              // 14 px is CodeMirror's estimate before it has measured a real line.
              if (rows.length > 0 && rows.every((height) => height > 14)) resolve();
              else requestAnimationFrame(check);
            };
            check();
          }),
      );
    }
    await page.screenshot({ path: `${outDir}${shot.name}.png` });
  });
}
