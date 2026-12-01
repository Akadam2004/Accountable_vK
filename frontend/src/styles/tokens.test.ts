import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { STAGE_COLOURS, STAGES, STATUS_COLOURS } from "../lib/stages";
import { tokenName, tokensIn } from "../test/tokens";

/** Spec 4.2: each colour token's light and dark value. */
const SPEC: Record<string, [light: string, dark: string]> = {
  "--page": ["#F0F4F5", "#04232E"],
  "--panel": ["#FFFFFF", "#000000"],
  "--raised": ["#FFFFFF", "#0B2A35"],
  "--strip": ["#E6ECEE", "#0A3341"],
  "--hover": ["#F7FAFA", "#0B1D23"],
  "--ink": ["#073B4C", "#CDD8DB"],
  "--ink-muted": ["#4F6E79", "#8FA8B0"],
  "--line": ["#E1E8EA", "#1C3640"],
  "--field-line": ["#C5D2D6", "#3C5A65"],
  "--midnight": ["#073B4C", "#073B4C"],
  "--on-strong": ["#FFFFFF", "#FFFFFF"],
  "--sea-green": ["#06D6A0", "#06D6A0"],
  "--sea-green-text": ["#037A5C", "#2EE8B6"],
  "--marigold": ["#FFC145", "#FFC145"],
  "--marigold-text": ["#8A5D00", "#FFD27A"],
  "--coral": ["#F78C6B", "#F78C6B"],
  "--coral-text": ["#B04A2C", "#FF9B7A"],
  "--cerulean": ["#118AB2", "#118AB2"],
  "--cerulean-text": ["#0E7396", "#4CC0E6"],
  "--cerulean-strong": ["#0E7396", "#0E7396"],
  "--raspberry": ["#EF476F", "#EF476F"],
  "--raspberry-text": ["#C42A50", "#FF7090"],
  "--raspberry-strong": ["#C42A50", "#C42A50"],
  "--raspberry-tint": ["#FBE4EA", "#351018"],
  "--won": ["#073B4C", "#CDD8DB"],
  "--on-won": ["#FFFFFF", "#073B4C"],
  "--lost": ["#9DB0B6", "#9DB0B6"],
  "--lost-text": ["#4F6E79", "#8FA8B0"],
  "--inverse": ["#073B4C", "#CDD8DB"],
  "--on-inverse": ["#FFFFFF", "#073B4C"],
  "--overlay": ["rgba(7, 59, 76, 0.28)", "rgba(0, 0, 0, 0.6)"],
  "--shadow": ["0 1px 2px rgba(7, 59, 76, 0.06)", "0 1px 2px rgba(0, 0, 0, 0.4)"],
  "--shadow-pop": ["0 6px 20px rgba(7, 59, 76, 0.16)", "0 6px 20px rgba(0, 0, 0, 0.5)"],
  "--shadow-lift": ["0 12px 28px rgba(7, 59, 76, 0.18)", "0 12px 28px rgba(0, 0, 0, 0.6)"],
  "--shadow-hover": ["0 2px 8px rgba(7, 59, 76, 0.1)", "0 2px 8px rgba(0, 0, 0, 0.5)"],
  "--shadow-side": ["-12px 0 32px rgba(7, 59, 76, 0.14)", "-12px 0 32px rgba(0, 0, 0, 0.5)"],
  "--tint-new": ["#CDF7EC", "#012F23"],
  "--tint-qualified": ["#FFEFCC", "#382A0F"],
  "--tint-proposal": ["#FDE2D9", "#361F18"],
  "--tint-negotiation": ["#CFE8F0", "#041E27"],
};

const TEXT = [
  "--ink",
  "--ink-muted",
  "--sea-green-text",
  "--marigold-text",
  "--coral-text",
  "--cerulean-text",
  "--raspberry-text",
  "--lost-text",
];
const TINTS = ["--tint-new", "--tint-qualified", "--tint-proposal", "--tint-negotiation"];

/** WCAG contrast ratio between two "#rrggbb" colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(bl);
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Each pair below `minimum`, as "text on surface: ratio", so a failure names it. */
function failing(tokens: Record<string, string>, pairs: [string, string][], minimum: number) {
  const value = (colour: string) => tokens[tokenName(colour) ?? colour];
  return pairs
    .map(([text, surface]) => [text, surface, contrast(value(text), value(surface))] as const)
    .filter(([, , ratio]) => ratio < minimum)
    .map(([text, surface, ratio]) => `${text} on ${surface}: ${ratio.toFixed(2)}`);
}

const every = (texts: string[], surfaces: string[]) =>
  texts.flatMap((text) => surfaces.map((surface) => [text, surface] as [string, string]));

/** Each pill's text on its fill: the six stages, the three statuses and the strong fills. */
const PILLS: [string, string][] = [
  ...STAGES.map((stage) => [STAGE_COLOURS[stage].pillText, STAGE_COLOURS[stage].pill]),
  ...Object.values(STATUS_COLOURS).map(({ color, background }) => [color, background]),
  ["--on-strong", "--cerulean-strong"],
  ["--on-strong", "--raspberry-strong"],
] as [string, string][];

/** The pairs the sign-in screen, the search results and the user menu use (spec 4.2, 4.5). */
const NEW_SCREENS: [string, string][] = [
  ["--ink-muted", "--page"], // The sign-in screen's lines.
  ...every(["--ink", "--ink-muted", "--sea-green-text"], ["--raised", "--hover"]), // Search results.
  ["--ink", "--strip"], // The user menu's initials.
  ["--ink-muted", "--raised"], // The user menu's email and Theme label.
];

/** Each mode's own block in tokens.css, so a token missing from either fails its values test. */
const MODES = [
  {
    mode: "light",
    tokens: tokensIn(":root"),
    column: 0,
    // The pairs light mode uses.
    text: [
      ...every(TEXT, ["--page", "--panel", "--raised", "--hover"]),
      ...every(["--ink", "--ink-muted"], ["--strip"]),
      ["--raspberry-text", "--raspberry-tint"],
      ...every(["--ink"], TINTS),
    ] as [string, string][],
  },
  {
    mode: "dark",
    tokens: tokensIn(':root[data-theme="dark"]'),
    column: 1,
    // Spec 4.2: every text token on every surface.
    text: every(TEXT, [
      "--page",
      "--panel",
      "--raised",
      "--strip",
      "--hover",
      "--raspberry-tint",
      ...TINTS,
    ]),
  },
];

describe.each(MODES)("$mode mode tokens", ({ mode, tokens, column, text }) => {
  it("are the values in spec 4.2", () => {
    for (const [name, values] of Object.entries(SPEC)) {
      expect(tokens[name], name).toBe(values[column].toLowerCase());
    }
  });

  it("set the colour scheme, for scrollbars, date pickers and menus", () => {
    expect(tokens["color-scheme"]).toBe(mode);
  });

  it("give text 4.5:1 on what it sits on", () => {
    expect(failing(tokens, text, 4.5)).toEqual([]);
  });

  it("give the sign-in screen, search results and user menu 4.5:1", () => {
    expect(failing(tokens, NEW_SCREENS, 4.5)).toEqual([]);
  });

  it("give every pill's text 4.5:1 on its pill", () => {
    expect(failing(tokens, PILLS, 4.5)).toEqual([]);
  });

  it("give the focus ring and chart lines 3:1 on panels and the page", () => {
    const lines = ["--cerulean-text", "--sea-green-text", "--ink-muted"];
    expect(failing(tokens, every(lines, ["--panel", "--page", "--raised"]), 3)).toEqual([]);
  });
});

describe("colours", () => {
  const src = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const COLOUR = [
    /#[0-9a-f]{3,8}\b/i,
    /\b(?:rgba?|hsla?)\(/i,
    /(?::|=)\s*["'{]?\s*["']?(?:white|black)\b/i,
  ];

  it("are named only in tokens.css (spec 3.5)", () => {
    const files = [
      ...readdirSync(src, { recursive: true, encoding: "utf8" })
        .filter((file) => /\.(tsx?|css)$/.test(file))
        .filter((file) => !/\.test\.tsx?$/.test(file) && !file.endsWith("tokens.css"))
        .map((file) => path.join(src, file)),
      path.join(src, "..", "index.html"),
    ];
    const found = files.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .map((line, i) => ({ line, at: `${path.relative(src, file)}:${i + 1}` }))
        .filter(({ line }) => COLOUR.some((pattern) => pattern.test(line)))
        .map(({ line, at }) => `${at}: ${line.trim()}`),
    );
    expect(found).toEqual([]);
  });
});
