import { describe, expect, it } from "vitest";
import { tagName } from "./tag-name.js";

describe("tagName", () => {
  it.each([
    ["linear-algebra", "Linear algebra"],
    ["metrics", "Metrics"],
    ["llm-serving", "LLM serving"],
    ["system-design", "System design"],
    ["cloud-networking", "Cloud networking"],
    ["gpu-memory", "GPU memory"],
    ["kv-cache", "KV cache"],
  ])("names %s as %s", (slug, name) => {
    expect(tagName(slug)).toBe(name);
  });

  it("capitalises an acronym anywhere in the slug, not only the first word", () => {
    expect(tagName("distributed-sql")).toBe("Distributed SQL");
  });

  it("does not treat a word that merely contains an acronym as one", () => {
    expect(tagName("aid-tools")).toBe("Aid tools");
  });
});
