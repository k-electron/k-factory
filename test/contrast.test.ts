import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FLOW_COLORS } from "../src/shared/pipeline.ts";

/**
 * #126: in both Appearances, every Flow's line and the running and Waiting markers stand out
 * from the surfaces they sit on (WCAG 3:1 for graphics), and text reads (4.5:1).
 */
const CSS = readFileSync(
  join(import.meta.dirname, "..", "web", "src", "index.css"),
  "utf8",
);

/** The custom properties one rule of index.css sets, by name. */
function tokens(selector: string): Map<string, string> {
  const start = CSS.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`no ${selector} rule in index.css`);
  const body = CSS.slice(start, CSS.indexOf("\n}", start)).replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  const set = new Map<string, string>();
  for (const [, name = "", raw = ""] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    set.set(name, raw.trim());
  }
  return set;
}

const LIGHT = tokens(":root,\n.light");
const DARK = tokens(".dark");
const SCHEMES = {
  light: LIGHT,
  dark: new Map([...LIGHT, ...DARK]),
};

/** A token's value with its var() references followed. */
function value(scheme: Map<string, string>, name: string): string {
  const raw = scheme.get(name);
  if (raw === undefined) throw new Error(`${name} is not set`);
  const reference = /^var\((--[\w-]+)\)$/.exec(raw)?.[1];
  return reference ? value(scheme, reference) : raw;
}

type Rgb = [number, number, number];

/** A colour as linear-light sRGB, each channel 0 to 1; one outside sRGB is an error. */
function linear(colour: string): Rgb {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour)?.[1];
  if (hex) {
    return [0, 2, 4].map((at) => {
      const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as Rgb;
  }
  const oklch = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(colour);
  if (!oklch) throw new Error(`can't read the colour ${colour}`);
  const [L = 0, C = 0, h = 0] = oklch.slice(1).map(Number);
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb: Rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  // A browser would map it into sRGB its own way, so the ratio here wouldn't be what shows.
  if (rgb.some((c) => c < -1e-4 || c > 1 + 1e-4))
    throw new Error(`${colour} is outside sRGB`);
  return rgb.map((c) => Math.min(1, Math.max(0, c))) as Rgb;
}

function luminance(colour: string): number {
  const [r, g, b] = linear(colour);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG's contrast ratio between two colours. */
function contrast(one: string, other: string): number {
  const [a, b] = [luminance(one), luminance(other)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const FLOWS = FLOW_COLORS.map((color) => `--flow-${color}`);
const MARKERS = ["--status-live", "--status-attention"];
/** Every surface a Flow's line or dot, or a marker, is drawn on, hovered and dragged included. */
const SURFACES = [
  "--background",
  "--card",
  "--muted",
  "--popover",
  "--secondary",
  "--accent",
];
/** Where words sit: pages, cards, Sheets and Dialogs. */
const TEXT_SURFACES = ["--background", "--card", "--muted", "--popover"];

describe("Flow and status colours in each Appearance", () => {
  it("every Flow token and status token has its own light and dark value", () => {
    for (const name of [...FLOWS, ...MARKERS]) {
      expect(LIGHT.has(name), `${name} in :root`).toBe(true);
      expect(DARK.has(name), `${name} in .dark`).toBe(true);
    }
  });

  for (const [appearance, scheme] of Object.entries(SCHEMES)) {
    it(`in ${appearance}, lines and markers reach 3:1 on every surface and text 4.5:1`, () => {
      const belowBar: string[] = [];
      const check = (names: string[], surfaces: string[], least: number) => {
        for (const name of names) {
          for (const surface of surfaces) {
            const ratio = contrast(value(scheme, name), value(scheme, surface));
            if (ratio < least)
              belowBar.push(`${name} on ${surface}: ${ratio.toFixed(2)}`);
          }
        }
      };
      check([...FLOWS, ...MARKERS], SURFACES, 3);
      // The markers also colour words (a Waiting badge, a finished ticket), so they read as text.
      check([...MARKERS, "--foreground", "--muted-foreground"], TEXT_SURFACES, 4.5);
      expect(belowBar).toEqual([]);
    });
  }
});

/** The custom properties the rule for `selector`, nested anywhere in index.css, sets. */
function ruleProperties(selector: string): Map<string, string> {
  const start = CSS.search(new RegExp(`\\n\\s*\\${selector} \\{`));
  if (start < 0) throw new Error(`no ${selector} rule in index.css`);
  const body = CSS.slice(start, CSS.indexOf("\n  }", start)).replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  return new Map(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name = "", raw = ""]) => [
      name,
      raw.trim(),
    ]),
  );
}

/** A colour written as a token, or as `color-mix(in srgb, …)` of two, worked out as a hex. */
function mixed(scheme: Map<string, string>, colour: string): string {
  const mix =
    /^color-mix\(in srgb, var\((--[\w-]+)\) ([\d.]+)%, var\((--[\w-]+)\)\)$/.exec(colour);
  if (!mix) return value(scheme, /^var\((--[\w-]+)\)$/.exec(colour)?.[1] ?? colour);
  const [, one = "", share = "0", other = ""] = mix;
  const channels = (hex: string) =>
    [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  const [a, b] = [channels(value(scheme, one)), channels(value(scheme, other))];
  const p = Number(share) / 100;
  return `#${a
    .map((c, i) => Math.round(c * p + (b[i] ?? 0) * (1 - p)))
    .map((c) => c.toString(16).padStart(2, "0"))
    .join("")}`;
}

describe("the Owner's message in the Reading view (ticket 237)", () => {
  const colour = (scheme: Map<string, string>, name: string) => {
    const raw = ruleProperties(".owner-message").get(name);
    if (raw === undefined) throw new Error(`.owner-message sets no ${name}`);
    return mixed(scheme, raw);
  };

  for (const [appearance, scheme] of Object.entries(SCHEMES)) {
    it(`in ${appearance}, its text and links reach 4.5:1 on its lightest and darkest stop`, () => {
      const stops = ["--owner-message-from", "--owner-message-to"].map((stop) =>
        colour(scheme, stop),
      );
      // A tint of the accent, not the page's own background.
      for (const stop of stops) expect(stop).not.toBe(value(scheme, "--background"));
      const words = {
        text: value(scheme, "--foreground"),
        link: colour(scheme, "--owner-message-link"),
      };
      const belowBar = Object.entries(words).flatMap(([what, ink]) =>
        stops.flatMap((stop) => {
          const ratio = contrast(ink, stop);
          return ratio < 4.5 ? [`${what} on ${stop}: ${ratio.toFixed(2)}`] : [];
        }),
      );
      expect(belowBar).toEqual([]);
    });
  }
});
