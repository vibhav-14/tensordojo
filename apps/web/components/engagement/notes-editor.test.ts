import { describe, expect, it } from "vitest";
import { isAllowedLink } from "./notes-editor";

const hrefOfLength = (length: number) => {
  const base = "https://example.com/";
  return base + "a".repeat(length - base.length);
};

describe("isAllowedLink", () => {
  // Catches: the editor accepting a link the API refuses, so the whole note then fails to
  // save on every keystroke. The API allows absolute http(s) URLs of up to 2048 characters.
  it.each([
    ["an https URL", "https://numpy.org/doc/", true],
    ["an http URL", "http://example.com", true],
    ["an href of exactly 2048 characters", hrefOfLength(2048), true],
    ["an href of 2049 characters", hrefOfLength(2049), false],
    ["a javascript: URL", "javascript:alert(1)", false],
    ["an ftp: URL", "ftp://example.com", false],
    ["a protocol-relative URL", "//evil.com", false],
    ["a URL with leading whitespace", " https://example.com", false],
  ])("%s -> %s", (_, url, allowed) => {
    expect(isAllowedLink(url)).toBe(allowed);
  });
});
