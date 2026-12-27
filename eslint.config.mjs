import { fileURLToPath } from "node:url";
import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import prettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/next-env.d.ts",
      "**/.venv/**",
      "content/**",
      "**/public/pyodide/**",
      "**/public/python/**",
      "**/.wrangler/**",
      "apps/web/out/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    plugins: { "@next/next": nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
    },
    // Absolute, because `pnpm -r lint` runs ESLint from each package directory.
    settings: { next: { rootDir: fileURLToPath(new URL("./apps/web/", import.meta.url)) } },
  },
  prettier,
);
