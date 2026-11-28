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
    if (shot.path === "/styleguide") {
      // CodeMirror measures line heights only once it is on screen; a full-page shot never
      // scrolls, so bring each editor into view until its gutter rows leave the 14 px estimate.
      for (const editor of await page.locator(".cm-editor").all()) {
        await editor.scrollIntoViewIfNeeded();
        await editor
          .locator(".cm-lineNumbers .cm-gutterElement")
          .nth(1)
          .evaluate(
            (el) =>
              new Promise<void>((resolve) => {
                const check = () =>
                  el.getBoundingClientRect().height > 14 ? resolve() : requestAnimationFrame(check);
                check();
              }),
          );
      }
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    await page.screenshot({ path: `${outDir}${shot.name}.png`, fullPage: true });
  });
}
