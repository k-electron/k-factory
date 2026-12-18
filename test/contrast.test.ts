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
const MARKERS = [
  "--status-live",
  "--status-attention",
  "--status-danger",
  "--status-done",
];
/**
 * Every surface a Flow's line or dot, or a marker, is drawn on, hovered and dragged included, and
 * the shades what floats and what sits in a well or band stand on (ticket 283).
 */
const SURFACES = [
  "--background",
  "--card",
  "--muted",
  "--popover",
  "--secondary",
  "--accent",
  "--shade-inset",
  "--shade-band",
  "--shade-raised",
];
/**
 * Where words sit: pages, cards, Sheets and Dialogs, since ticket 351 a band's ground (a sheet's
 * header, a Session's foot), and since ticket 624 the raised face of what floats (a sheet, a
 * Dialog, a menu), where a failed action's words are drawn in danger red.
 */
const TEXT_SURFACES = [
  "--background",
  "--card",
  "--muted",
  "--popover",
  "--shade-band",
  "--shade-raised",
];
/**
 * Where a wash is drawn: every text surface but the raised face. In what floats, a wash stands on
 * a band (the Idea sheet's header, Recover's), so grey words over it still read (ticket 624).
 */
const WASH_GROUNDS = TEXT_SURFACES.filter((surface) => surface !== "--shade-raised");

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
      // A well holds typed words and quiet lines, never a status's words: a Prompt, New
      // Workspace's folders, the Idea queue's hint (ticket 356).
      check(["--foreground", "--muted-foreground"], ["--shade-inset"], 4.5);
      expect(belowBar).toEqual([]);
    });
  }
});

/**
 * Ticket 239 (ADR 0046): the Decor role is three of Primer's own hues that are not status hues,
 * and a wash shows one at most at the wash alpha, so text and markers still read over it.
 */
const DECOR = ["--decor-blue", "--decor-cyan", "--decor-pink"];
/** Primer's own values (fgColor-accent, color-ansi-cyan, fgColor-sponsors), light and dark. */
const PRIMER_DECOR = {
  light: ["#0969da", "#1b7c83", "#bf3989"],
  dark: ["#4493f8", "#39c5cf", "#db61a2"],
};
const STATUS = ["--status-live", "--status-attention", "--destructive"];

/** `top` at `alpha` over `bottom`, as a browser composites it: in sRGB, as stored. */
function blend(top: string, bottom: string, alpha: number): string {
  const channels = (hex: string) =>
    [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  const [over, under] = [channels(top), channels(bottom)];
  return `#${over
    .map((c, i) => Math.round(c * alpha + (under[i] ?? 0) * (1 - alpha)))
    .map((c) => c.toString(16).padStart(2, "0"))
    .join("")}`;
}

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

/** How finely the wash alpha is set: the strongest step of this size the bar allows. */
const WASH_STEP = 0.02;

/** Text below 4.5:1 and markers below 3:1 over each Decor hue at `alpha` on each text surface. */
function belowBarOverWash(scheme: Map<string, string>, alpha: number): string[] {
  const belowBar: string[] = [];
  for (const surface of WASH_GROUNDS) {
    for (const hue of DECOR) {
      const backdrop = blend(value(scheme, hue), value(scheme, surface), alpha);
      const check = (names: string[], least: number) => {
        for (const name of names) {
          const ratio = contrast(value(scheme, name), backdrop);
          if (ratio < least)
            belowBar.push(`${name} over ${hue} on ${surface}: ${ratio.toFixed(2)}`);
        }
      };
      check(["--foreground", "--muted-foreground"], 4.5);
      check(MARKERS, 3);
    }
  }
  return belowBar;
}

describe("Decor colours in each Appearance", () => {
  it("are Primer's own accent blue, cyan and sponsors pink, light and dark", () => {
    expect(DECOR.map((name) => LIGHT.get(name))).toEqual(PRIMER_DECOR.light);
    expect(DECOR.map((name) => DARK.get(name))).toEqual(PRIMER_DECOR.dark);
  });

  for (const [appearance, scheme] of Object.entries(SCHEMES)) {
    it(`in ${appearance}, none is a status hue`, () => {
      const statuses = STATUS.map((name) => value(scheme, name).toLowerCase());
      expect(DECOR.filter((name) => statuses.includes(value(scheme, name)))).toEqual([]);
    });

    it(`in ${appearance}, text reaches 4.5:1 and markers 3:1 over every Decor wash`, () => {
      const alpha = Number(value(scheme, "--decor-wash-alpha"));
      expect(alpha).toBeGreaterThan(0);
      expect(belowBarOverWash(scheme, alpha)).toEqual([]);
    });

    // A wash fainter than the bar asks for reads as nothing, above all in dark (spec 238: the
    // wash alpha is "set by the contrast test"), so it is the strongest step the bar allows.
    it(`in ${appearance}, the wash alpha is the strongest the bar allows, a step of ${WASH_STEP}`, () => {
      const alpha = Number(value(scheme, "--decor-wash-alpha"));
      expect(belowBarOverWash(scheme, alpha + WASH_STEP)).not.toEqual([]);
    });
  }
});

/** A colour as `#rrggbb`, as the screen shows it. */
function hexOf(colour: string): string {
  return `#${linear(colour)
    .map((c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))
    .map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255))
    .map((c) => c.toString(16).padStart(2, "0"))
    .join("")}`;
}

/**
 * Ticket 243: the Idea sheet opens in its Flow's colour, a wash in the Flow's hue at the wash
 * alpha across its header, so the title and the line under it read over the wash of every Flow.
 */
describe("the Idea sheet's header over its Flow's wash", () => {
  for (const [appearance, scheme] of Object.entries(SCHEMES)) {
    it(`in ${appearance}, text reaches 4.5:1 over every Flow's wash`, () => {
      const alpha = Number(value(scheme, "--decor-wash-alpha"));
      const belowBar: string[] = [];
      for (const flow of FLOWS) {
        const backdrop = blend(
          hexOf(value(scheme, flow)),
          hexOf(value(scheme, "--background")),
          alpha,
        );
        for (const name of ["--foreground", "--muted-foreground"]) {
          const ratio = contrast(value(scheme, name), backdrop);
          if (ratio < 4.5) belowBar.push(`${name} over ${flow}: ${ratio.toFixed(2)}`);
        }
      }
      expect(belowBar).toEqual([]);
    });
  }
});

describe("the Owner's message in the Chat view (ticket 237)", () => {
  const colour = (scheme: Map<string, string>, name: string) => {
    const raw = ruleProperties(".owner-message").get(name);
    if (raw === undefined) throw new Error(`.owner-message sets no ${name}`);
    return mixed(scheme, raw);
  };

  // Its tint is decoration on a surface, so it comes from the Decor role, at most at the wash
  // alpha, like every other wash (ADR 0046); the Accent stays for actions, links and focus.
  for (const [appearance, scheme] of Object.entries(SCHEMES)) {
    it(`in ${appearance}, it is tinted with Decor blue, never past the wash alpha`, () => {
      const alpha = Number(value(scheme, "--decor-wash-alpha"));
      for (const stop of ["--owner-message-from", "--owner-message-to"]) {
        const raw = ruleProperties(".owner-message").get(stop) ?? "";
        const tint =
          /^color-mix\(in srgb, var\(--decor-blue\) ([\d.]+)%, var\(--background\)\)$/.exec(
            raw,
          );
        expect(tint, `${stop}: ${raw}`).not.toBeNull();
        expect(Number(tint?.[1]) / 100).toBeLessThanOrEqual(alpha);
      }
    });
  }

  it("draws nothing in the Accent", () => {
    const start = CSS.indexOf("\n  .owner-message {");
    const body = CSS.slice(start, CSS.indexOf("\n  }", start));
    expect(body).not.toContain("--primary");
  });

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

/**
 * Links in Claude's replies in the Chat view (ticket 141) are words, so they read at 4.5:1
 * on every surface text sits on. The Accent's fill (`primary`, Primer's bgColor-accent-emphasis)
 * doesn't in dark, so a link takes Primer's own link colour, fgColor-accent: `link`.
 */
describe("a link in the Chat view", () => {
  it("is Primer's fgColor-accent, light and dark", () => {
    expect(LIGHT.get("--link")).toBe("#0969da");
    expect(DARK.get("--link")).toBe("#4493f8");
  });

  for (const [appearance, scheme] of Object.entries(SCHEMES)) {
    it(`in ${appearance}, reaches 4.5:1 on every text surface`, () => {
      const belowBar = TEXT_SURFACES.flatMap((surface) => {
        const ratio = contrast(value(scheme, "--link"), value(scheme, surface));
        return ratio < 4.5 ? [`--link on ${surface}: ${ratio.toFixed(2)}`] : [];
      });
      expect(belowBar).toEqual([]);
    });
  }

  it("is how Claude's replies draw their links", () => {
    const start = CSS.indexOf("\n  .markdown {");
    const body = CSS.slice(start, CSS.indexOf("\n  }", start));
    expect(/& a \{\s*color: var\(--link\);/.test(body)).toBe(true);
  });
});

/**
 * Ticket 283 (spec 280, ADR 0048, design language 1.5): the Owner's ask for shadows as well as shading. Five
 * elevation levels and three shades, each a token with a light and a dark value from Primer's
 * own (primitives 10, the version the theme's colours come from), so depth plays nicely with
 * the theme.
 */
const PRIMER_SHADOWS = {
  light: {
    resting: "0px 1px 1px 0px #1f23280f, 0px 1px 3px 0px #1f23280f",
    raised: "0px 1px 1px 0px #25292e1a, 0px 3px 6px 0px #25292e1f",
    floating:
      "0px 0px 0px 1px #d1d9e080, 0px 6px 12px -3px #25292e0a, 0px 6px 18px 0px #25292e1f",
    overlay: "0px 0px 0px 1px #d1d9e0, 0px 40px 80px 0px #25292e3d",
    dragged: "0px 0px 0px 1px #d1d9e0, 0px 56px 112px 0px #25292e52",
  },
  dark: {
    resting: "0px 1px 1px 0px #01040999, 0px 1px 3px 0px #01040999",
    raised: "0px 1px 1px 0px #01040966, 0px 3px 6px 0px #010409cc",
    floating:
      "0px 0px 0px 1px #3d444d, 0px 6px 12px -3px #01040966, 0px 6px 18px 0px #01040966",
    overlay: "0px 0px 0px 1px #3d444d, 0px 24px 48px 0px #010409",
    dragged: "0px 0px 0px 1px #3d444d, 0px 32px 64px 0px #010409",
  },
};
/**
 * Primer's neutral backgrounds. Where two named ones meet (light's bgColor-inset is its
 * bgColor-muted; dark's card and overlay are both bgColor-muted), the shade takes the next step
 * of Primer's neutral scale away from the page (light neutral 2, dark neutral 3).
 */
const PRIMER_SHADES = {
  light: { inset: "#eff2f5", band: "#f6f8fa", raised: "#ffffff" },
  dark: { inset: "#010409", band: "#151b23", raised: "#212830" },
};
const LEVELS = Object.keys(PRIMER_SHADOWS.light);
const SHADES = Object.keys(PRIMER_SHADES.light);

/** Each top-lit shading index.css draws (`.shade-lit-<shade>`): its top and bottom stops. */
function shadings(scheme: Map<string, string>): Map<string, [string, string]> {
  const found = new Map<string, [string, string]>();
  for (const [, shade = "", body = ""] of CSS.matchAll(
    /\n\s*\.shade-lit-([\w-]+) \{([^}]*)\}/g,
  )) {
    const stop = (name: string) => {
      const raw = new RegExp(`--shade-lit-${name}:\\s*([^;]+);`).exec(body)?.[1] ?? "";
      return value(scheme, /^var\((--[\w-]+)\)$/.exec(raw.trim())?.[1] ?? raw);
    };
    found.set(shade, [stop("from"), stop("to")]);
  }
  return found;
}

describe("shadows and shades in each Appearance (ticket 283)", () => {
  it("every level and shade is Primer's own, light and dark", () => {
    for (const appearance of ["light", "dark"] as const) {
      const rule = appearance === "light" ? LIGHT : DARK;
      expect(
        Object.fromEntries(LEVELS.map((l) => [l, rule.get(`--elevation-${l}`)])),
      ).toEqual(PRIMER_SHADOWS[appearance]);
      expect(
        Object.fromEntries(SHADES.map((s) => [s, rule.get(`--shade-${s}`)])),
      ).toEqual(PRIMER_SHADES[appearance]);
    }
  });

  for (const [appearance, scheme] of Object.entries(SCHEMES)) {
    it(`in ${appearance}, the three shades differ and none is a status hue`, () => {
      const shades = SHADES.map((s) => value(scheme, `--shade-${s}`).toLowerCase());
      expect(new Set(shades).size).toBe(3);
      const statuses = [...STATUS, ...MARKERS].map((n) => value(scheme, n).toLowerCase());
      expect(shades.filter((shade) => statuses.includes(shade))).toEqual([]);
    });

    it(`in ${appearance}, no shadow is drawn in a status hue`, () => {
      const statuses = [...STATUS, ...MARKERS].map((n) =>
        value(scheme, n).toLowerCase().slice(1, 7),
      );
      const inStatus = LEVELS.filter((level) =>
        statuses.some((hue) => value(scheme, `--elevation-${level}`).includes(hue)),
      );
      expect(inStatus).toEqual([]);
    });

    it(`in ${appearance}, each shade has a top-lit shading, from it towards another shade`, () => {
      const lit = shadings(scheme);
      expect([...lit.keys()].sort()).toEqual([...SHADES].sort());
      const shades = SHADES.map((s) => value(scheme, `--shade-${s}`));
      for (const [shade, [from, to]] of lit) {
        expect(from, shade).toBe(value(scheme, `--shade-${shade}`));
        expect(shades, shade).toContain(to);
        expect(to, shade).not.toBe(from);
      }
    });

    it(`in ${appearance}, text reaches 4.5:1 and markers 3:1 on every shade and shading stop`, () => {
      const backdrops = new Map<string, string>(
        SHADES.map((s) => [`--shade-${s}`, value(scheme, `--shade-${s}`)]),
      );
      for (const [shade, [top, bottom]] of shadings(scheme)) {
        backdrops.set(`shade-lit-${shade}'s top`, top);
        backdrops.set(`shade-lit-${shade}'s bottom`, bottom);
      }
      const belowBar: string[] = [];
      for (const [where, backdrop] of backdrops) {
        const check = (names: string[], least: number) => {
          for (const name of names) {
            const ratio = contrast(value(scheme, name), backdrop);
            if (ratio < least) belowBar.push(`${name} on ${where}: ${ratio.toFixed(2)}`);
          }
        };
        check(["--foreground", "--muted-foreground"], 4.5);
        check(MARKERS, 3);
      }
      expect(belowBar).toEqual([]);
    });
  }
});

/**
 * Ticket 474 (#182, design language 1.1): an attention notice or badge is drawn on Primer's
 * attention wash (bgColor-attention-muted), its icon and title in the attention colour and its
 * description muted, and each still reads.
 */
describe("the attention wash", () => {
  for (const [appearance, scheme] of Object.entries(SCHEMES)) {
    it(`in ${appearance}, attention, foreground and muted words read on it at 4.5:1`, () => {
      const wash = value(scheme, "--status-attention-muted");
      const belowBar = ["--status-attention", "--foreground", "--muted-foreground"]
        .map((name) => [name, contrast(value(scheme, name), wash)] as const)
        .filter(([, ratio]) => ratio < 4.5)
        .map(([name, ratio]) => `${name}: ${ratio.toFixed(2)}`);
      expect(belowBar).toEqual([]);
    });
  }

  it("is set in light and in dark", () => {
    expect(LIGHT.has("--status-attention-muted")).toBe(true);
    expect(DARK.has("--status-attention-muted")).toBe(true);
  });
});

/**
 * Ticket 836 (design language 1.1): a Live or Done Badge stands in its status's quiet pair, a
 * tint of the hue over whatever it sits on, with words the hue drawn towards the foreground
 * (deeper in light, lighter in dark), both derived from the status token, never a hex of their
 * own; Attention's pair is its wash above.
 */
describe("a status's quiet pair", () => {
  const recipe = (hue: string) => {
    const of = (name: string) =>
      new RegExp(`\\n\\s*${name}:\\s*([^;]+);`)
        .exec(CSS)?.[1]
        ?.replace(/\s+/g, " ")
        .replace(/\( | (?=\))/g, (gap) => gap.trim())
        .trim() ?? "";
    const fill = /^color-mix\(in srgb, var\((--[\w-]+)\) ([\d.]+)%, transparent\)$/.exec(
      of(`--color-status-${hue}-muted`),
    );
    const words = of(`--color-status-${hue}-muted-foreground`);
    return { fill, words };
  };

  for (const hue of ["live", "done"]) {
    it(`${hue}'s tint and words both come from --status-${hue}`, () => {
      const { fill, words } = recipe(hue);
      expect(fill?.[1]).toBe(`--status-${hue}`);
      expect(Number(fill?.[2])).toBeLessThanOrEqual(16);
      expect(words).toMatch(
        new RegExp(
          `^color-mix\\(in srgb, var\\(--status-${hue}\\) [\\d.]+%, var\\(--foreground\\)\\)$`,
        ),
      );
    });

    for (const [appearance, scheme] of Object.entries(SCHEMES)) {
      it(`in ${appearance}, ${hue}'s words read at 4.5:1 on its tint over every text surface`, () => {
        const { fill, words } = recipe(hue);
        const ink = mixed(scheme, words);
        const belowBar = TEXT_SURFACES.flatMap((surface) => {
          const tint = blend(
            value(scheme, `--status-${hue}`),
            value(scheme, surface),
            Number(fill?.[2]) / 100,
          );
          const ratio = contrast(ink, tint);
          return ratio < 4.5 ? [`on ${surface}: ${ratio.toFixed(2)}`] : [];
        });
        expect(belowBar).toEqual([]);
      });
    }
  }
});

describe("a control's edge (ticket 373, design language 1.5)", () => {
  /** Where a control stands: the page, a group's band, a sheet's or menu's raised face, a well. */
  const GROUNDS = ["--background", "--shade-inset", "--shade-band", "--shade-raised"];

  it("is Primer's borderColor-emphasis in light, and a step lighter on Primer's scale in dark", () => {
    expect(value(SCHEMES.light, "--control-edge")).toBe("#818b98");
    expect(value(SCHEMES.dark, "--control-edge")).toBe("#9198a1");
  });

  for (const [appearance, scheme] of Object.entries(SCHEMES)) {
    it(`in ${appearance}, reaches 3:1 on every ground a control stands on`, () => {
      const belowBar = GROUNDS.map(
        (ground) =>
          [
            ground,
            contrast(value(scheme, "--control-edge"), value(scheme, ground)),
          ] as const,
      )
        .filter(([, ratio]) => ratio < 3)
        .map(([ground, ratio]) => `${ground}: ${ratio.toFixed(2)}`);
      expect(belowBar).toEqual([]);
    });

    it(`in ${appearance}, placeholder and control text keep 4.5:1 on the control's own fill`, () => {
      const belowBar: string[] = [];
      for (const ground of GROUNDS) {
        // A control's fill: clear in light, `--input` at 30% over its ground in dark (shadcn's
        // `dark:bg-input/30`), which the edge no longer shares.
        const fill =
          appearance === "dark"
            ? blend(value(scheme, "--input"), value(scheme, ground), 0.3)
            : value(scheme, ground);
        for (const ink of ["--foreground", "--muted-foreground"]) {
          const ratio = contrast(value(scheme, ink), fill);
          if (ratio < 4.5) belowBar.push(`${ink} on ${ground}: ${ratio.toFixed(2)}`);
        }
      }
      expect(belowBar).toEqual([]);
    });
  }

  it("is the edge of every vendored control, and none takes its edge from the fill's token", () => {
    const ui = join(import.meta.dirname, "..", "web", "src", "components", "ui");
    for (const file of [
      "input",
      "textarea",
      "select",
      "combobox",
      "radio-group",
      "toggle",
    ]) {
      const source = readFileSync(join(ui, `${file}.tsx`), "utf8");
      expect(source, file).toContain("border-control-edge");
      expect(source, file).not.toMatch(/\bborder-input\b/);
    }
  });
});
