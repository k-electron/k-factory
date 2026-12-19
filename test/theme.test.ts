import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { offenders as matching, sourceFiles, WEB } from "./sources.ts";

/** shadcn/ui's own files, kept as the registry ships them. */
const VENDORED = join(WEB, "components", "ui");

/** Each line of the web's own source that matches `pattern`, as "file:line". */
const offenders = (pattern: RegExp) =>
  matching(
    pattern,
    sourceFiles(WEB, /\.tsx?$/).filter((file) => !file.startsWith(VENDORED)),
  );

describe("colours come from the theme's tokens", () => {
  it("no web source has a hex colour", () => {
    expect(offenders(/#[0-9a-fA-F]{3,8}\b/)).toEqual([]);
  });

  it("no web source uses a Tailwind palette colour", () => {
    const palette =
      /\b(?:bg|text|border|ring|fill|stroke|outline|from|via|to|decoration|shadow)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b/;
    expect(offenders(palette)).toEqual([]);
  });
});

/**
 * Ticket 283 (design language 1.5): depth is one system. Nothing outside `components/ui/` names
 * a shadow of its own, and what floats takes its level's token and stands on the raised face.
 */
const OWN_SHADOW =
  /(?<![\w-])(?:inset-)?shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl|\[[^\]]*\]|\([^)]*\)))?(?=["'`\s]|$)/;

/** No shadow is allowed by name: Go to latest's halo is the decor glow (issue 835). */
const ALLOWED_SHADOWS: string[] = [];

describe("depth comes from the elevation tokens", () => {
  // Issue 399: shadcn's own files keep the rule too, so a control stands flat on its surface,
  // its edge its border, and a vendored card sits flat (issue 835).
  it("no web source, components/ui included, names a shadow of its own", () => {
    const own = new RegExp(OWN_SHADOW.source, "g");
    const found = sourceFiles(WEB, /\.tsx?$/).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, at) =>
          // Words in a comment, such as "a static shadow", name no class.
          [...(/^\s*(?:\*|\/\/|\/\*)/.test(line) ? [] : line.matchAll(own))]
            .map(([shadow]) => shadow)
            .filter((shadow) => !ALLOWED_SHADOWS.includes(shadow))
            .map((shadow) => `${relative(WEB, file)}:${at + 1} ${shadow}`),
        ),
    );
    expect(found).toEqual([]);
  });

  // Issue 835: only layers that float above the page cast a shadow. Cards, chips, rows and
  // controls sit flat, so the resting and raised levels, and the lift between them, are gone.
  it("only floating layers cast shadows: no resting or raised level", () => {
    const css = readFileSync(join(WEB, "index.css"), "utf8");
    expect(css).not.toMatch(/--(?:elevation|shadow)-(?:resting|raised)\b/);
    expect(css).not.toMatch(/\.elevation-lift\b/);
    // components/ui/ included: the registry's card rested on a shadow.
    const named = /\b(?:shadow-resting|shadow-raised|elevation-lift)\b/;
    expect(matching(named, sourceFiles(WEB, /\.tsx?$/))).toEqual([]);
  });

  it("the scan catches Tailwind's own sizes and arbitrary shadows, and lets the tokens be", () => {
    const caught = (classes: string) => OWN_SHADOW.test(`"${classes}"`);
    for (const own of [
      "shadow",
      "shadow-xs",
      "shadow-sm",
      "shadow-md",
      "shadow-lg",
      "shadow-xl",
      "shadow-2xl",
      "shadow-[0_1px_2px_black]",
      "inset-shadow-sm",
    ])
      expect(caught(`p-2 ${own}`), own).toBe(true);
    for (const token of [
      "shadow-floating",
      "shadow-overlay",
      "shadow-dragged",
      "shadow-none",
      "drop-shadow-none",
    ])
      expect(caught(`p-2 ${token}`), token).toBe(false);
  });

  /** What floats, where it is drawn, and its level. */
  const FLOATING = [
    { file: "components/ui/sheet.tsx", slot: "sheet-content", level: "overlay" },
    { file: "components/ui/drawer.tsx", slot: "drawer-popup", level: "overlay" },
    { file: "components/ui/dialog.tsx", slot: "dialog-content", level: "overlay" },
    {
      file: "components/ui/alert-dialog.tsx",
      slot: "alert-dialog-content",
      level: "overlay",
    },
    { file: "components/ui/popover.tsx", slot: "popover-content", level: "floating" },
    { file: "components/ui/select.tsx", slot: "select-content", level: "floating" },
    { file: "components/ui/combobox.tsx", slot: "combobox-content", level: "floating" },
    {
      file: "components/ui/dropdown-menu.tsx",
      slot: "dropdown-menu-content",
      level: "floating",
    },
    {
      file: "components/ui/dropdown-menu.tsx",
      slot: "dropdown-menu-sub-content",
      level: "floating",
    },
    { file: "components/IdeaChip.tsx", slot: "dragged-chip", level: "dragged" },
    { file: "components/IdeaChip.tsx", slot: "drag-hint", level: "floating" },
  ];

  /** The classes written on the element that carries `slot`, up to its props. */
  function classesAt(file: string, slot: string): string {
    const source = readFileSync(join(WEB, file), "utf8");
    const at = source.search(new RegExp(`data-(?:slot="${slot}"|${slot}=)`));
    if (at < 0) throw new Error(`${file} has no ${slot}`);
    const element = source.slice(
      at,
      source.indexOf(">", source.indexOf("className", at)),
    );
    // A class list kept in a constant is read where it is defined.
    const named = [...element.matchAll(/\b([A-Z][A-Z_]+)\b/g)].map(
      ([, name]) => new RegExp(`const ${name} =\\s*"([^"]*)"`).exec(source)?.[1] ?? "",
    );
    return [...element.matchAll(/"([^"]*)"/g)]
      .map(([, text]) => text)
      .concat(named)
      .join(" ");
  }

  for (const { file, slot, level } of FLOATING) {
    it(`${slot} floats at ${level}, on the raised face, and names no other shadow`, () => {
      const classes = classesAt(file, slot).split(/\s+/);
      expect(classes).toContain(`shadow-${level}`);
      expect(classes).toContain("bg-shade-raised");
      expect(
        classes.filter(
          (name) => /(?:^|:)shadow-/.test(name) && name !== `shadow-${level}`,
        ),
      ).toEqual([]);
    });
  }
});

/**
 * Issue 830: corners come from three steps, `sm` 6 px, `md` 8 px and `lg` 10 px, all from
 * `--radius`, and `full` for dots, pills and counts (design language 1.5). `rounded-[inherit]`
 * names no size: it takes its parent's step.
 */
const OWN_RADIUS =
  /(?<![\w-])rounded(?:-(?:[tblrse]|tl|tr|bl|br|ss|se|es|ee))?(?:-(?:xs|xl|[2-4]xl|\[(?!inherit\])[^\]]*\])|(?=["'`\s]))/;
const OWN_RADIUS_RULE = /border-radius\s*:\s*(?!9999px)[\d.]+(?:px|rem|em)/;

describe("corners come from the three radius steps (issue 830)", () => {
  it("no web source, components/ui included, names a radius of its own", () => {
    const outsideComments = (pattern: RegExp) =>
      new RegExp(`^(?!\\s*(?://|\\*|/\\*)).*${pattern.source}`);
    expect([
      ...matching(outsideComments(OWN_RADIUS), sourceFiles(WEB, /\.tsx?$/)),
      ...matching(OWN_RADIUS_RULE, sourceFiles(WEB, /\.css$/)),
    ]).toEqual([]);
  });

  it("the scan catches Tailwind's other sizes and bracketed radii, and lets the steps be", () => {
    const caught = (classes: string) => OWN_RADIUS.test(`"${classes}"`);
    for (const own of [
      "rounded",
      "rounded-xs",
      "rounded-xl",
      "rounded-2xl",
      "rounded-t-xl",
      "rounded-[10px]",
      "rounded-[4px]",
    ])
      expect(caught(`p-2 ${own}`), own).toBe(true);
    for (const step of [
      "rounded-sm",
      "rounded-md",
      "rounded-lg",
      "rounded-t-lg",
      "rounded-full",
      "rounded-[inherit]",
    ])
      expect(caught(`p-2 ${step}`), step).toBe(false);
    expect(OWN_RADIUS_RULE.test("border-radius: 0.375rem;")).toBe(true);
    expect(OWN_RADIUS_RULE.test("border-radius: var(--radius-sm);")).toBe(false);
  });
});

/**
 * Ticket 474 (#182, design language 1.1): danger means work failed or stopped. Its words are
 * `status-danger` (Primer's fgColor-danger); `destructive` is a fill, too weak as text in light.
 * A notice drawn in danger is failing work, the one thing announced as an alert (3.2), so a
 * warning drawn in danger, which would be announced politely, can't pass.
 */
describe("danger is for work that failed or stopped", () => {
  const everywhere = (pattern: RegExp) => matching(pattern, sourceFiles(WEB, /\.tsx?$/));

  it("no web source, components/ui included, writes words in the destructive fill", () => {
    expect(everywhere(/(?<![\w-])text-destructive\b/)).toEqual([]);
  });

  it("a notice drawn in danger is announced as an alert", () => {
    const found = sourceFiles(WEB, /\.tsx$/).flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/<Alert\b[^>]*>/g)]
        .map(([tag]) => tag)
        .filter((tag) => /variant="destructive"/.test(tag) && !/role="alert"/.test(tag))
        .map((tag) => `${relative(WEB, file)}: ${tag}`),
    );
    expect(found).toEqual([]);
  });
});

/**
 * Ticket 476 (#182, design language 1.2): no text is smaller than Caption, 12 px. An arbitrary
 * size under it (`text-[10px]`, `text-[0.6rem]`) is the only way to write one, as Tailwind's own
 * scale starts at `text-xs`.
 */
describe("no text under 12 px", () => {
  it("no web source, components/ui included, sets an arbitrary text size under 12 px", () => {
    const sizes = /(?<![\w-])text-\[(\d*\.?\d+)(px|rem|em)\]/g;
    const found = sourceFiles(WEB, /\.tsx?$/).flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(sizes)]
        .filter(([, size, unit]) => Number(size) * (unit === "px" ? 1 : 16) < 12)
        .map(([name]) => `${relative(WEB, file)} ${name}`),
    );
    expect(found).toEqual([]);
  });
});

/**
 * Ticket 836 (design language 1.8): every changing number takes tabular figures, so a count or a
 * percentage keeps its width as it changes. The body sets them once and Claude's prose sets its
 * own back to proportional, so no component names them.
 */
describe("figures are tabular everywhere but in prose", () => {
  const CSS = readFileSync(join(WEB, "index.css"), "utf8");
  /** The declarations of the first rule whose selector is `selector`, in the base layer on. */
  const rule = (selector: RegExp) => {
    const start = CSS.search(selector);
    return start < 0 ? "" : CSS.slice(start, CSS.indexOf("}", start));
  };

  it("the body sets tabular figures", () => {
    expect(rule(/\n\s*body \{\n\s*@apply bg-background/)).toMatch(/\btabular-nums\b/);
  });

  it("Claude's prose sets proportional figures back", () => {
    expect(rule(/\n\s*\.markdown \{/)).toMatch(/\bproportional-nums\b/);
  });

  it("no web source, components/ui included, names tabular figures of its own", () => {
    expect(matching(/\btabular-nums\b/, sourceFiles(WEB, /\.tsx?$/))).toEqual([]);
  });
});
