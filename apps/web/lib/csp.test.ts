import { describe, expect, it } from "vitest";
import { contestSolveCsp, pythonWorkerCsp } from "./csp";

/** The policy as directive name to its sources. */
function parse(policy: string): Map<string, string[]> {
  return new Map(
    policy.split("; ").map((directive) => {
      const [name, ...sources] = directive.split(" ");
      return [name!, sources];
    }),
  );
}

const API = "https://api.tensordojo.example";

describe("contestSolveCsp", () => {
  // Catches: the contest page being able to reach any origin but ours and the API (an
  // injected script phoning a solver), or being framed by another site.
  it("connects only to the site and the API, and cannot be framed", () => {
    const policy = parse(contestSolveCsp({ apiOrigin: API, dev: false }));
    expect(policy.get("connect-src")).toEqual(["'self'", API]);
    expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
    expect(policy.get("default-src")).toEqual(["'self'"]);
    expect(policy.get("object-src")).toEqual(["'none'"]);
  });

  // Catches: production allowing eval or a remote script origin.
  it("allows no remote scripts and no eval in production", () => {
    const scripts = parse(contestSolveCsp({ apiOrigin: API, dev: false })).get("script-src");
    expect(scripts).toEqual(["'self'", "'unsafe-inline'"]);
  });

  // Catches: `next dev` breaking on the contest page (React's dev build evals, hot reload
  // uses a websocket).
  it("adds what next dev needs only in development", () => {
    const policy = parse(contestSolveCsp({ apiOrigin: API, dev: true }));
    expect(policy.get("script-src")).toContain("'unsafe-eval'");
    expect(policy.get("connect-src")).toEqual(["'self'", API, "ws:"]);
  });
});

// Catches: the policy that keeps pasted code from acting as the learner being loosened. That it
// holds in a browser is in e2e/practice.spec.ts.
it("lets the Python worker load its own files and nothing else", () => {
  expect(pythonWorkerCsp("dojo.example")).toBe(
    "default-src 'none'; " +
      "script-src dojo.example/python/ dojo.example/pyodide/ 'wasm-unsafe-eval'; " +
      "connect-src dojo.example/python/ dojo.example/pyodide/",
  );
});
