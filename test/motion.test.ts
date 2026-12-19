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
/** What a glow might animate and mustn't (ticket 239, rule 12): it paints on every frame. */
const PAINT = "box-shadow|filter|background-position";
/** The same, as a script's keyframes name them. */
const PAINT_IN_SCRIPT = "boxShadow|filter|backgroundPosition";

/** Each check, as a pattern for one line of a script or style sheet. */
const BANNED = {
  /** Tailwind's `transition` and `transition-all` both move box-shadow, filter and more. */
  wholeTransition: /["'`\s]transition(?:-all)?["'`\s]/,
  transitionClass: new RegExp(
    `transition-shadow\\b|transition-\\[[^\\]]*\\b(?:${LAYOUT}|${PAINT})\\b`,
  ),
  transitionRule: new RegExp(
    `transition(?:-property)?\\s*:[^;]*\\b(?:all|${LAYOUT}|${PAINT})\\b`,
  ),
} as const;

const scripts = (files: string[]) => files.filter((file) => /\.tsx?$/.test(file));
const sheets = (files: string[]) => files.filter((file) => file.endsWith(".css"));

/** Each @keyframes rule in `files` that moves a layout property or paints, by name. */
function bannedKeyframes(files: string[]): string[] {
  return files.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g)]
      .filter(([, , body]) =>
        new RegExp(`\\b(?:${LAYOUT}|${PAINT})\\s*:`).test(body ?? ""),
      )
      .map(([, name]) => name ?? ""),
  );
}

/**
 * Each line, in a script that calls `animate`, that writes a layout property or a painted one
 * into a frame.
 */
function bannedScriptFrames(files: string[]): string[] {
  const animating = scripts(files).filter((file) =>
    readFileSync(file, "utf8").includes(".animate("),
  );
  return offenders(
    new RegExp(`\\b(?:${LAYOUT}|${PAINT_IN_SCRIPT})\\s*:\\s*["'\`\\d]`),
    animating,
  );
}

/** Every check over `files`, named, so a failure says which rule and where. */
function breaches(files: string[]) {
  return {
    wholeTransition: offenders(BANNED.wholeTransition, scripts(files)),
    bannedTransitionClass: offenders(BANNED.transitionClass, files),
    bannedTransitionRule: offenders(BANNED.transitionRule, sheets(files)),
    bannedKeyframes: bannedKeyframes(sheets(files)),
    bannedScriptFrames: bannedScriptFrames(files),
  };
}

const NONE = {
  wholeTransition: [],
  bannedTransitionClass: [],
  bannedTransitionRule: [],
  bannedKeyframes: [],
  bannedScriptFrames: [],
};

const REDUCED = "@media (prefers-reduced-motion: reduce)";

/** `css` split into what its reduced-motion blocks hold and what lies outside them. */
function underReducedMotion(css: string): { inside: string; outside: string } {
  let inside = "";
  let outside = "";
  let from = 0;
  for (let at = css.indexOf(REDUCED); at >= 0; at = css.indexOf(REDUCED, from)) {
    outside += css.slice(from, at);
    let depth = 0;
    let end = css.indexOf("{", at);
    do {
      if (css[end] === "{") depth++;
      if (css[end] === "}") depth--;
      end++;
    } while (depth > 0 && end < css.length);
    inside += css.slice(at, end);
    from = end;
  }
  return { inside, outside: outside + css.slice(from) };
}

/** Each innermost rule in `css`: its selectors, one by one, and its declarations. */
function rules(css: string): { selectors: string[]; body: string }[] {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{};]+)\{([^{}]*)\}/g)].map(
    ([, selector = "", body = ""]) => ({
      selectors: selector.split(",").map((one) => one.trim().replace(/\s+/g, " ")),
      body,
    }),
  );
}

/**
 * Each selector in `css` that loops for ever and that no reduced-motion block stops (design
 * language 1.6, rule 14): a loop doesn't run under reduced motion, it shows its resting frame.
 * The pulse is reduced motion's own sign of loading, so a loop on it may run (ticket 854).
 */
function unstoppedLoops(css: string): string[] {
  const { inside, outside } = underReducedMotion(css);
  const stopped = new Set(
    rules(inside)
      .filter(({ body }) => /\banimation(?:-name)?\s*:\s*none\s*[;}]?/.test(body))
      .flatMap(({ selectors }) => selectors),
  );
  return rules(outside)
    .filter(
      ({ body }) =>
        /\banimation(?:-iteration-count)?\s*:[^;]*\binfinite\b/.test(body) &&
        !/\bmotion-pulse\b/.test(body),
    )
    .flatMap(({ selectors }) => selectors)
    .filter((selector) => !stopped.has(selector));
}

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
      // Ticket 239: a glow fades a blurred layer; box-shadow, filter and background-position
      // never animate (design language 1.6, rule 12).
      plant(
        "e.tsx",
        `const d = "shadow-md transition-shadow";\nconst e = "transition-[filter]";\nconst f = "transition-[opacity,background-position]";`,
      ),
      plant(
        "f.ts",
        `el.animate([\n  { boxShadow: "0 0 0 red" },\n  { filter: "blur(8px)" },\n  { backgroundPosition: "0 0" },\n], 200);`,
      ),
      plant(
        "g.css",
        `.c {\n  transition: box-shadow 1s;\n}\n.d {\n  transition-property: opacity, filter;\n}\n.e {\n  transition: background-position 1s;\n}\n@keyframes glow {\n  to {\n    box-shadow: 0 0 8px red;\n  }\n}\n@keyframes blur {\n  to {\n    filter: blur(4px);\n  }\n}\n@keyframes pan {\n  to {\n    background-position: 100% 0;\n  }\n}\n@keyframes fade {\n  to {\n    opacity: 0;\n  }\n}\n`,
      ),
    ]);
    expect(
      Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v.length])),
    ).toEqual({
      wholeTransition: 2,
      bannedTransitionClass: 4,
      bannedTransitionRule: 5,
      bannedKeyframes: 4,
      bannedScriptFrames: 5,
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

  it("every loop stops under reduced motion", () => {
    expect(unstoppedLoops(readFileSync(join(WEB, "index.css"), "utf8"))).toEqual([]);
  });

  it("the loop check catches a loop that reduced motion leaves running", () => {
    const css = `.spin {
  animation: turn 1s linear infinite;
}
.wave::after {
  animation-name: wave;
  animation-iteration-count: infinite;
}
.once {
  animation: turn 1s;
}
.loading {
  animation: motion-pulse 2s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  @layer components {
    .wave::after {
      animation-name: none;
    }
  }
}
`;
    expect(unstoppedLoops(css)).toEqual([".spin"]);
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

/**
 * Issue 829: the motion tokens time every transition (design language 1.6, rule 2). Only
 * index.css writes a duration or a curve; a script or a class names a token instead. A comment
 * may still mention one. Tailwind's stock pulse is a timing of its own too (ticket 854).
 */
const RAW_MOTION =
  /cubic-bezier\(|\bduration-(?:\[|\d)|\bease-(?:\[|in\b|out\b|in-out\b|linear\b)|\bduration:\s*\d|\beasing:\s*["'`]|\banimate-pulse\b/;

/** Each line of a script in `files` that times motion itself, comments left out. */
function rawMotion(files: string[]): string[] {
  const code = new RegExp(`^(?!\\s*(?://|\\*|/\\*)).*(?:${RAW_MOTION.source})`);
  return offenders(code, scripts(files));
}

describe("only the motion tokens time motion (issue 829)", () => {
  it("no script or class in the web's source writes its own duration or curve", () => {
    expect(rawMotion(sourceFiles(WEB, /\.tsx?$/))).toEqual([]);
  });

  it("the check catches each way of writing one, and lets a token or a comment by", () => {
    const dir = mkdtempSync(join(tmpdir(), "motion-raw-"));
    const file = join(dir, "a.tsx");
    writeFileSync(
      file,
      [
        `const a = "transition-opacity duration-450";`,
        `const b = "duration-[calc(var(--x)*400ms)]";`,
        `const c = "ease-[cubic-bezier(0.32,0.72,0,1)]";`,
        `const d = "ease-in-out";`,
        `const e = { duration: 400, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };`,
        `el.animate(frames, { duration: 300 });`,
        `el.animate(frames, { easing: "ease" });`,
        `const g = "animate-pulse rounded-md";`,
        `const f = "duration-(--motion-open-duration) ease-(--motion-open-easing)";`,
        `el.animate(frames, motionToken("close"));`,
        ` * a \`cubic-bezier(…)\` as CSS draws it`,
        `// duration-200 was the registry's`,
      ].join("\n"),
    );
    expect(rawMotion([file]).map((line) => line.split(":").at(-1))).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
    ]);
  });
});

/** `css`'s top-level blocks, each with its selector and everything inside its braces. */
function topLevelBlocks(css: string): { selector: string; body: string }[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks: { selector: string; body: string }[] = [];
  let depth = 0;
  let start = 0;
  let open = 0;
  for (let at = 0; at < text.length; at++) {
    if (text[at] === "{" && depth++ === 0) open = at;
    if (text[at] === "}" && --depth === 0) {
      blocks.push({
        selector: text.slice(start, open).trim(),
        body: text.slice(open + 1, at),
      });
      start = at + 1;
    }
  }
  return blocks;
}

/** The motion tokens whose durations time `slot`'s animation in `css`, in order. */
function timingOf(css: string, slot: string): string[] {
  const block = topLevelBlocks(css).find(
    ({ selector, body }) =>
      selector.includes(`[data-slot="${slot}"]`) && body.includes("animation-duration"),
  );
  return [
    ...(block?.body ?? "").matchAll(
      /animation-duration:\s*var\(--motion-([\w-]+)-duration\)/g,
    ),
  ].map(([, token]) => token ?? "");
}

/** Each line of a script in `files` where a menu's, popover's or picker's trigger presses. */
function pressingTriggers(files: string[]): string[] {
  return scripts(files).flatMap((file) =>
    [
      ...readFileSync(file, "utf8").matchAll(
        /<(DropdownMenu|Popover|Select|Combobox)Trigger\b[\s\S]*?<\/\1Trigger>/g,
      ),
    ]
      .filter(([trigger]) => trigger.includes("decor-press"))
      .map(([, kind]) => `${file}: ${kind}Trigger`),
  );
}

describe("the Skeleton pulses on the app's own pulse (ticket 854)", () => {
  it("pulses on motion-pulse, the Spinner's pulse under reduced motion", () => {
    const css = readFileSync(join(WEB, "index.css"), "utf8");
    const skeleton = topLevelBlocks(css).find(
      ({ selector }) => selector === '[data-slot="skeleton"]',
    );
    expect(skeleton?.body).toMatch(/animation:\s*motion-pulse\b[^;]*\binfinite\b/);
  });
});

describe("small overlays snap, and a press moves (ticket 849)", () => {
  const css = readFileSync(join(WEB, "index.css"), "utf8");

  it("snap is 150 ms in and 100 ms out", () => {
    const root =
      topLevelBlocks(css).find(({ selector }) => selector === ":root")?.body ?? "";
    expect(root).toMatch(/--motion-snap-duration:\s*150ms;/);
    expect(root).toMatch(/--motion-snap-out-duration:\s*100ms;/);
  });

  it("menus, selects, comboboxes and popovers take snap; sheets and dialogs keep open and close", () => {
    for (const slot of [
      "select-content",
      "dropdown-menu-content",
      "dropdown-menu-sub-content",
      "popover-content",
      "combobox-content",
    ])
      expect({ slot, timing: timingOf(css, slot) }).toEqual({
        slot,
        timing: ["snap", "snap-out"],
      });
    for (const slot of ["sheet-content", "dialog-content", "alert-dialog-content"])
      expect({ slot, timing: timingOf(css, slot) }).toEqual({
        slot,
        timing: ["open", "close"],
      });
  });

  it("a press shifts 1 px down and never scales", () => {
    const pressing = rules(css).filter(({ selectors }) =>
      selectors.some((selector) => selector.includes("decor-press")),
    );
    expect(pressing.some(({ body }) => /translate:\s*0 1px;/.test(body))).toBe(true);
    expect(pressing.filter(({ body }) => /\bscale\b/.test(body))).toEqual([]);
  });

  it("no menu's or picker's trigger presses", () => {
    expect(pressingTriggers(sourceFiles(WEB, /\.tsx$/))).toEqual([]);
  });

  it("the trigger check catches a trigger that presses", () => {
    const dir = mkdtempSync(join(tmpdir(), "motion-press-"));
    const file = join(dir, "a.tsx");
    writeFileSync(
      file,
      `<DropdownMenuTrigger asChild>\n  <Button className="decor-press" />\n</DropdownMenuTrigger>\n<PopoverTrigger asChild>\n  <Button />\n</PopoverTrigger>\n<ButtonCard className="decor-press" />`,
    );
    expect(pressingTriggers([file])).toEqual([`${file}: DropdownMenuTrigger`]);
  });
});

describe("the wide screen's Sheet travels a short way (ticket 855)", () => {
  // tw-animate reads a bare step such as `-10` as a share of the sheet's size, so the 40 px is a
  // length.
  it("slides 40 px from its edge with a fade, never its whole size", () => {
    const sheet = join(WEB, "components/ui/sheet.tsx");
    expect(
      offenders(/slide-(?:in-from|out-to)-(?:right|left|top|bottom)(?![\w-])/, [sheet]),
    ).toEqual([]);
    const text = readFileSync(sheet, "utf8");
    expect(text).toMatch(/data-\[state=open\]:slide-in-from-right-\[2\.5rem\]/);
    expect(text).toMatch(/data-\[state=closed\]:slide-out-to-right-\[2\.5rem\]/);
    expect(text).toMatch(/data-\[state=open\]:fade-in-0\b/);
    expect(text).toMatch(/data-\[state=closed\]:fade-out-0\b/);
  });
});
