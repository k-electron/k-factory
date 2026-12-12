import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cssTimeInMs, easingCurve } from "../web/src/motion.ts";
import { offenders, sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 187: only transform and opacity move, colour may change, and reduced motion fades
 * rather than cutting (design language §1.6, ADR 0029). Scans all of the web's source,
 * shadcn's files included.
 */
const LAYOUT = "width|height|top|left|right|bottom|margin|padding|inset";

/** Each check, as a pattern for one line of a script or style sheet. */
const BANNED = {
  /** Tailwind's `transition` and `transition-all` both move box-shadow, filter and more. */
  wholeTransition: /["'`\s]transition(?:-all)?["'`\s]/,
  layoutTransitionClass: new RegExp(`transition-\\[[^\\]]*\\b(?:${LAYOUT})\\b`),
  wholeOrLayoutTransitionRule: new RegExp(
    `transition(?:-property)?\\s*:[^;]*\\b(?:all|${LAYOUT})\\b`,
  ),
} as const;

const scripts = (files: string[]) => files.filter((file) => /\.tsx?$/.test(file));
const sheets = (files: string[]) => files.filter((file) => file.endsWith(".css"));

/** Each @keyframes rule in `files` that moves a layout property, by name. */
function layoutKeyframes(files: string[]): string[] {
  return files.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g)]
      .filter(([, , body]) => new RegExp(`\\b(?:${LAYOUT})\\s*:`).test(body ?? ""))
      .map(([, name]) => name ?? ""),
  );
}

/** Each line, in a script that calls `animate`, that writes a layout property into a frame. */
function layoutScriptFrames(files: string[]): string[] {
  const animating = scripts(files).filter((file) =>
    readFileSync(file, "utf8").includes(".animate("),
  );
  return offenders(new RegExp(`\\b(?:${LAYOUT})\\s*:\\s*["'\`\\d]`), animating);
}

/** Every check over `files`, named, so a failure says which rule and where. */
function breaches(files: string[]) {
  return {
    wholeTransition: offenders(BANNED.wholeTransition, scripts(files)),
    layoutTransitionClass: offenders(BANNED.layoutTransitionClass, files),
    wholeOrLayoutTransitionRule: offenders(
      BANNED.wholeOrLayoutTransitionRule,
      sheets(files),
    ),
    layoutKeyframes: layoutKeyframes(sheets(files)),
    layoutScriptFrames: layoutScriptFrames(files),
  };
}

const NONE = {
  wholeTransition: [],
  layoutTransitionClass: [],
  wholeOrLayoutTransitionRule: [],
  layoutKeyframes: [],
  layoutScriptFrames: [],
};

describe("only transform, opacity and colour move", () => {
  it("nothing in the web's source moves another property", () => {
    expect(breaches(sourceFiles(WEB, /\.(tsx?|css)$/))).toEqual(NONE);
  });

  it("each check catches what it bans", () => {
    const dir = mkdtempSync(join(tmpdir(), "motion-scan-"));
    const plant = (name: string, text: string) => {
      writeFileSync(join(dir, name), text);
      return join(dir, name);
    };
    const found = breaches([
      plant("a.tsx", `const a = "flex transition-all";\nconst b = "p-2 transition ";`),
      plant("b.tsx", `const c = "transition-[height,opacity]";`),
      plant(
        "c.ts",
        `const frames = [\n  { height: "0px" },\n  { height: "40px" },\n];\nel.animate(frames, 200);`,
      ),
      plant(
        "d.css",
        `.a {\n  transition: all 1s;\n}\n.b {\n  transition-property: width;\n}\n@keyframes grow {\n  from {\n    max-height: 0;\n  }\n}\n`,
      ),
    ]);
    expect(
      Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v.length])),
    ).toEqual({
      wholeTransition: 2,
      layoutTransitionClass: 1,
      wholeOrLayoutTransitionRule: 2,
      layoutKeyframes: 1,
      layoutScriptFrames: 2,
    });
  });
});

describe("reduced motion fades", () => {
  it("no duration goes to zero under reduced motion", () => {
    const css = readFileSync(join(WEB, "index.css"), "utf8");
    const blocks = css.split("@media (prefers-reduced-motion: reduce)").slice(1);
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      const body = block.slice(0, block.indexOf("\n}\n"));
      expect(body).not.toMatch(/duration:\s*0m?s/);
    }
    expect(
      offenders(
        /motion-reduce:(?:duration-0|animate-none|transition-none)/,
        sourceFiles(WEB, /\.tsx?$/),
      ),
    ).toEqual([]);
  });

  it("reduced motion keeps Primer's easing", () => {
    const css = readFileSync(join(WEB, "index.css"), "utf8");
    const block = css.split("@media (prefers-reduced-motion: reduce)")[1] ?? "";
    expect(block.slice(0, block.indexOf("\n}\n"))).not.toMatch(/-easing:/);
  });
});

describe("a motion token's length", () => {
  // Tickets 188 and 224: the build writes 200ms as .2s, so the unit is read, not assumed.
  it("reads milliseconds and seconds alike", () => {
    expect(cssTimeInMs("200ms")).toBe(200);
    expect(cssTimeInMs(".2s")).toBe(200);
    expect(cssTimeInMs(" 0.3s")).toBe(300);
  });

  it("reads a missing token as no time at all", () => {
    expect(cssTimeInMs("")).toBe(0);
  });
});

describe("a motion token's curve, for motion a script steps through (ticket 227)", () => {
  it("follows CSS's cubic-bezier, from 0 to 1", () => {
    // CSS's `ease` is cubic-bezier(0.25, 0.1, 0.25, 1); halfway through it is at 0.8024.
    const ease = easingCurve("cubic-bezier(0.25, 0.1, 0.25, 1)");
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeCloseTo(0.8024, 3);
    // A curve symmetric about its middle is halfway there halfway through.
    expect(easingCurve("cubic-bezier(0.42, 0, 0.58, 1)")(0.5)).toBeCloseTo(0.5, 4);
  });

  it("is a straight line for anything else", () => {
    expect(easingCurve("linear")(0.3)).toBeCloseTo(0.3, 6);
    expect(easingCurve("")(0.7)).toBeCloseTo(0.7, 6);
  });
});
