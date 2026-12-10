/**
 * Words written in capitals when they appear in a tag slug. Plain capitalisation would show
 * "llm-serving" as "Llm serving"; listing the acronyms keeps the label readable.
 */
const ACRONYMS: ReadonlyMap<string, string> = new Map(
  [
    "ai",
    "api",
    "cdn",
    "cpu",
    "dns",
    "etl",
    "gpu",
    "http",
    "ip",
    "kv",
    "llm",
    "ml",
    "nat",
    "sla",
    "slo",
    "sql",
    "tcp",
    "vpc",
  ].map((word) => [word, word.toUpperCase()]),
);

/**
 * The display name for a tag slug: words split on hyphens, the first word capitalised and
 * known acronyms in capitals. "linear-algebra" -> "Linear algebra", "llm-serving" -> "LLM serving".
 */
export function tagName(slug: string): string {
  return slug
    .split("-")
    .map((word, i) => {
      const acronym = ACRONYMS.get(word);
      if (acronym) return acronym;
      return i === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
    })
    .join(" ");
}
