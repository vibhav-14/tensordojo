import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Most suites build an in-process PGlite database (migrations included) in a setup hook.
    // That takes about a second alone but can exceed vitest's 10 s default when every
    // workspace suite runs in parallel on a loaded machine, so setup hooks get more room.
    hookTimeout: 60_000,
    // Each test also runs real queries against PGlite; under the same load a test can pass
    // vitest's 5 s default, so tests get the same kind of headroom.
    testTimeout: 30_000,
  },
});
