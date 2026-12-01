import { fileURLToPath } from "node:url";
import { includeIgnoreFile } from "@eslint/compat";
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  includeIgnoreFile(fileURLToPath(new URL(".gitignore", import.meta.url))),
  // The mockups are a design record, not the app's code.
  globalIgnores(["docs/mockups/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: { complexity: ["error", 15] },
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    // Plain scripts the page loads as they are, such as the theme script (spec 3.5).
    files: ["frontend/public/*.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["e2e/**", "scripts/**", ".claude/hooks/**", "*.{js,ts}", "frontend/*.ts"],
    languageOptions: { globals: globals.node },
  },
  {
    // A change's one-off Playwright scripts run in Node and run code in Chrome's pages.
    files: ["docs/changes/**/*.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ["e2e/**"],
    // Playwright declares a fixture that needs no other fixtures as `async ({}, use) => …`.
    rules: { "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }] },
  },
);
