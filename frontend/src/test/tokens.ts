import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const TOKENS_CSS = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "styles", "tokens.css"),
  "utf8",
);

/** The custom properties and `color-scheme` set in one block of tokens.css, by name. */
export function tokensIn(selector: string): Record<string, string> {
  const start = TOKENS_CSS.indexOf(`${selector} {`);
  if (start < 0) return {};
  const body = TOKENS_CSS.slice(start, TOKENS_CSS.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+|color-scheme):\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value.trim().toLowerCase(),
    ]),
  );
}

/** The token a "var(--name)" value refers to, such as "--won". */
export function tokenName(value: string): string | undefined {
  return /^var\((--[\w-]+)\)$/.exec(value)?.[1];
}
