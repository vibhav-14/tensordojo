import { describe, expect, it } from "vitest";
import { DEFAULT_REDIRECT, safeRedirect } from "./redirect";

describe("safeRedirect", () => {
  // Catches: a link like /auth?redirect=//evil.com sending people to a lookalike site after
  // they sign in (open redirect), or running script via javascript:.
  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["repeated parameter", ["/problems/a", "/problems/b"]],
    ["protocol-relative", "//evil.com"],
    ["protocol-relative with path", "//evil.com/problems"],
    ["backslash", "/\\evil.com"],
    ["tab inside the slashes", "/\t/evil.com"],
    ["newline", "/problems\n"],
    ["absolute http", "https://evil.com/problems"],
    ["javascript scheme", "javascript:alert(1)"],
    ["relative without slash", "problems"],
    ["the auth page", "/auth"],
    ["the auth page with a query", "/auth?mode=signup"],
  ])("falls back to the default for %s", (_name, value) => {
    expect(safeRedirect(value)).toBe(DEFAULT_REDIRECT);
  });

  // Catches: people losing the page, filters or anchor they were on before signing in.
  it.each([
    ["/problems/softmax", "/problems/softmax"],
    ["/problems?tag=attention&page=2", "/problems?tag=attention&page=2"],
    ["/problems/softmax#editor", "/problems/softmax#editor"],
    ["/authors", "/authors"],
  ])("keeps the same-site path %s", (value, expected) => {
    expect(safeRedirect(value)).toBe(expected);
  });
});
