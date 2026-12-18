import { readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { STATUS } from "../web/src/status.ts";
import { offenders as matching, sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 479 (#183, ux principle 25, "the same job looks and works the same everywhere"): one
 * disclosure chevron, one section heading style and one icon for each thing.
 */

/** shadcn/ui's own files, kept as the registry ships them. */
const VENDORED = join(WEB, "components", "ui");

/** The web's own components, outside `components/ui/`. */
const ownSources = () =>
  sourceFiles(WEB, /\.tsx?$/).filter((file) => !file.startsWith(VENDORED));

/** Each line of the web's own source that names `icon` from lucide. */
const naming = (icon: string) => matching(new RegExp(`\\b${icon}\\b`), ownSources());

describe("one icon for each thing", () => {
  // A disclosure is `ChevronRight`, turning down as it opens (the Chat view's tool rows and
  // Progress); a Select's own chevron lives in components/ui/.
  it("no disclosure turns a ChevronDown", () => {
    expect(naming("ChevronDown")).toEqual([]);
  });

  // Workspace settings opens from `SlidersHorizontal` (design language 1.7); `Settings2` looks
  // like the app's Settings.
  it("Workspace settings never opens from Settings2", () => {
    expect(naming("Settings2")).toEqual([]);
  });

  // `TerminalSquare` is lucide's old name for `SquareTerminal`, the TUI view's one icon.
  it("the TUI view is SquareTerminal everywhere", () => {
    expect(naming("TerminalSquare")).toEqual([]);
  });
});

/** The Heading style (design language 1.2): 16 px, medium, the title's tracking. */
const HEADING = ["text-base", "font-medium", "tracking-title"];

/**
 * The Design page shows the type scale itself, its chapters at Title size and its specimens'
 * names as the specimens they label, so its files keep their own headings.
 */
const isDesignPage = (file: string) => basename(file).startsWith("Design");

describe("one section heading style in sheets and pages", () => {
  it("every section heading takes the Heading style", () => {
    const opening = /<(h2|h3)\b[^>]*>/g;
    const off = ownSources()
      .filter((file) => file.endsWith(".tsx") && !isDesignPage(file))
      .flatMap((file) =>
        [...readFileSync(file, "utf8").matchAll(opening)].flatMap(([tag]) => {
          const classes = /className="([^"]*)"/.exec(tag)?.[1]?.split(/\s+/) ?? [];
          const missing = HEADING.filter((name) => !classes.includes(name));
          return missing.length > 0
            ? [`${relative(WEB, file)} ${tag} lacks ${missing}`]
            : [];
        }),
      );
    expect(off).toEqual([]);
  });
});

/**
 * Ticket 836 (design language 2.2): a state looks the same everywhere, so every state's badge is
 * drawn by `StatusBadge` from the one set, and a muted word is `muted-foreground` in both
 * Appearances, never the foreground faded by hand.
 */
describe("one status set", () => {
  it("no Badge outside StatusBadge.tsx says a state's label", () => {
    const labels: string[] = Object.values(STATUS).map(({ label }) => label);
    const opening = /<Badge\b[^>]*>([^<{]*)/g;
    const off = ownSources()
      .filter((file) => file.endsWith(".tsx") && basename(file) !== "StatusBadge.tsx")
      .flatMap((file) =>
        [...readFileSync(file, "utf8").matchAll(opening)]
          .filter(([, words = ""]) => labels.includes(words.trim()))
          .map(([, words = ""]) => `${relative(WEB, file)} ${words.trim()}`),
      );
    expect(off).toEqual([]);
  });

  it("no Badge outside StatusBadge.tsx takes a status's quiet pair", () => {
    const off = ownSources()
      .filter((file) => basename(file) !== "StatusBadge.tsx")
      .flatMap((file) =>
        [...readFileSync(file, "utf8").matchAll(/<Badge\b[^>]*>/g)]
          .filter(
            ([tag]) =>
              /variant=\{?["'`]?(attention|live|done)\b/.test(tag) ||
              /variant=\{/.test(tag),
          )
          .map(([tag]) => `${relative(WEB, file)} ${tag}`),
      );
    expect(off).toEqual([]);
  });

  // Amended after a check of the reference's real styles: a count that labels a heading is
  // muted as a whole; only a count that is content mutes its denominator alone (a Figure).
  it("a count beside a heading is muted as a whole, never a Figure", () => {
    const stopCount = /function StopCount[\s\S]*?<Badge\b([^>]*)>/.exec(
      readFileSync(join(WEB, "components", "MetroLine.tsx"), "utf8"),
    )?.[1];
    expect(stopCount).toMatch(/\btext-muted-foreground\b/);
    const fold = /function Fold\([\s\S]*?<\/FoldTrigger>/.exec(
      readFileSync(join(WEB, "components", "TicketsAndChildren.tsx"), "utf8"),
    )?.[0];
    expect(fold).toBeDefined();
    expect(fold).not.toMatch(/<Figure\b/);
    expect(fold).toMatch(/\btext-muted-foreground\b/);
  });

  it("no web source outside components/ui fades the foreground for muted words", () => {
    expect(naming("text-foreground/\\d+")).toEqual([]);
  });
});

describe("icons and pages follow the design language (issue 833)", () => {
  // Design language 1.7: a lucide icon is 16 px, or 14 px in a chip; nothing smaller.
  it("no icon is drawn at 12 px", () => {
    expect(matching(/\bsize-3(?![.\d])/, ownSources())).toEqual([]);
  });

  // Every page scrolls in PageMain, which keeps room under the TopBar's notices (ticket 227).
  it("the board scrolls through PageMain on every width, as the other pages do", () => {
    const page = readFileSync(join(WEB, "components", "WorkspacePage.tsx"), "utf8");
    expect(page).not.toMatch(/\bScrollArea\b/);
  });
});

/** The Title style (design language 1.2, issue 832): 16 px, semibold, the title's tracking. */
const TITLE = ["text-base", "font-semibold", "tracking-title"];

describe("one Title style: the TopBar's place name at 16 px", () => {
  const read = (name: string) => readFileSync(join(WEB, "components", name), "utf8");
  const classesOf = (source: string, pattern: RegExp) =>
    pattern.exec(source)?.[1]?.split(/\s+/) ?? [];

  it("the TopBar's place name sets its size, not inheriting it", () => {
    const classes = classesOf(read("TopBar.tsx"), /<h1 className="([^"]*)"/);
    expect(TITLE.filter((name) => !classes.includes(name))).toEqual([]);
  });

  it("the Design page shows the Title at the size the TopBar draws", () => {
    const classes = classesOf(
      read("DesignFoundations.tsx"),
      /name: "Title",[^}]*className: "([^"]*)"/,
    );
    expect(TITLE.filter((name) => !classes.includes(name))).toEqual([]);
  });

  it("the design language gives the Title as 16 px", () => {
    const doc = readFileSync(join(WEB, "..", "..", "docs", "design-language.md"), "utf8");
    expect(/^\| Title +\| Geist 16 px, semibold/m.test(doc)).toBe(true);
  });
});
