"use client";

import { useId } from "react";
import type { ProgrammingLanguage } from "@tensordojo/shared";

export const LANGUAGE_LABELS: Record<ProgrammingLanguage, string> = {
  python: "Python 3",
  cpp: "C++17",
};

/** The language a program problem is solved in; each language keeps its own draft. */
export function LanguagePicker({
  languages,
  value,
  onChange,
}: {
  languages: ProgrammingLanguage[];
  value: ProgrammingLanguage;
  onChange: (language: ProgrammingLanguage) => void;
}) {
  const id = useId();
  return (
    <span className="flex items-center gap-1.5">
      <label htmlFor={id} className="text-xs text-fg-muted">
        Language
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as ProgrammingLanguage)}
        className="rounded-md border border-border-strong bg-surface px-2 py-1 font-mono text-xs text-fg"
      >
        {languages.map((language) => (
          <option key={language} value={language}>
            {LANGUAGE_LABELS[language]}
          </option>
        ))}
      </select>
    </span>
  );
}
