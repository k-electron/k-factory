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

/**
 * The Design page shows the type scale itself, its chapters at Title size and its specimens'
 * names as the specimens they label, so its files keep their own headings.
 */
const isDesignPage = (file: string) => basename(file).startsWith("Design");

describe("one section heading style in pages", () => {
  // Ticket 837: the Heading tier is one class, `text-heading`, not a component, since each
  // heading keeps its own level, id and layout.
  it("every section heading takes the Heading tier's class", () => {
    const opening = /<(h2|h3)\b[^>]*>/g;
    const off = ownSources()
      .filter((file) => file.endsWith(".tsx") && !isDesignPage(file))
      .flatMap((file) =>
        [...readFileSync(file, "utf8").matchAll(opening)].flatMap(([tag]) => {
          const classes = /className="([^"]*)"/.exec(tag)?.[1]?.split(/\s+/) ?? [];
          return classes.includes("text-heading")
            ? []
            : [`${relative(WEB, file)} ${tag}`];
        }),
      );
    expect(off).toEqual([]);
  });
});

/**
 * Ticket 837 (#828, design language 1.2): three title tiers, each one font-size token that
 * carries its size, weight, tracking and line height, so a title is one class and no
 * component sets a size or tracking of its own.
 */
describe("three title tiers, each one class", () => {
  const read = (name: string) => readFileSync(join(WEB, "components", name), "utf8");
  const classesOf = (source: string, pattern: RegExp) =>
    pattern.exec(source)?.[1]?.split(/\s+/) ?? [];

  it("no web source, components/ui included, sets tracking or a size above the tiers", () => {
    const sources = sourceFiles(WEB, /\.(tsx?|css)$/);
    expect(matching(/\btracking-|\btext-(?:lg|x+l|[2-9]xl)\b/, sources)).toEqual([]);
  });

  it("each registry title takes its tier", () => {
    const tiers: Record<string, [string, string]> = {
      "ui/empty.tsx": ["EmptyTitle", "text-display"],
      "ui/dialog.tsx": ["DialogTitle", "text-title"],
      "ui/alert-dialog.tsx": ["AlertDialogTitle", "text-title"],
      "ui/sheet.tsx": ["SheetTitle", "text-title"],
      "ui/drawer.tsx": ["DrawerTitle", "text-title"],
      "ui/card.tsx": ["CardTitle", "text-title"],
    };
    const off = Object.entries(tiers).flatMap(([file, [title, tier]]) => {
      const body = new RegExp(`function ${title}\\b[\\s\\S]*?\\n}\\n`).exec(
        read(file),
      )?.[0];
      return body?.includes(tier) ? [] : [`${title} ${tier}`];
    });
    expect(off).toEqual([]);
  });

  it("a notice's title wraps on a phone rather than clipping, so no caller undoes a clamp", () => {
    expect(read("ui/alert.tsx")).not.toMatch(/line-clamp/);
    expect(matching(/<AlertTitle className=/, ownSources())).toEqual([]);
  });

  it("the TopBar's place name is the Title", () => {
    expect(classesOf(read("TopBar.tsx"), /<h1 className="([^"]*)"/)).toContain(
      "text-title",
    );
  });

  it("the Design page shows each tier by its class", () => {
    const source = read("DesignFoundations.tsx");
    const off = ["Display", "Title", "Heading", "Label"].filter(
      (name) =>
        !classesOf(
          source,
          new RegExp(`name: "${name}",[^}]*className: "([^"]*)"`),
        ).includes(`text-${name.toLowerCase()}`),
    );
    expect(off).toEqual([]);
  });

  it("the design language gives the Title as 16 px", () => {
    const doc = readFileSync(join(WEB, "..", "..", "docs", "design-language.md"), "utf8");
    expect(/^\| Title +\| Geist 16 px, semibold/m.test(doc)).toBe(true);
  });
});

/**
 * Ticket 837: one fold row. Progress's folds, the Idea sheet's "Open a Session at…", the
 * Pipeline's Empty Flows and a transcript's folded block all use `FoldTrigger`; only the
 * Metro line's Done Stop, a Stop that happens to fold, keeps its own chevron.
 */
describe("one fold trigger", () => {
  it("the chevron turns as a fold opens in one place", () => {
    const turning = matching(/\[data-state=open\]>svg\]:rotate-90/, ownSources());
    expect(turning.map((line) => line.split(":")[0])).toEqual([
      "components/FoldTrigger.tsx",
    ]);
  });

  it("only FoldTrigger and the Metro line draw a chevron on a CollapsibleTrigger", () => {
    const both = ownSources().filter((file) => {
      const source = readFileSync(file, "utf8");
      return /\bChevronRight\b/.test(source) && /\bCollapsibleTrigger\b/.test(source);
    });
    expect(both.map((file) => basename(file)).sort()).toEqual([
      "FoldTrigger.tsx",
      "MetroLine.tsx",
    ]);
  });
});

/**
 * Ticket 837: a group inside a sheet (a Session row, On GitHub) is one class, `sheet-group`,
 * the band's ground with the cards' corner and a sheet group's padding.
 */
describe("one sheet group", () => {
  it("is defined once and pasted nowhere", () => {
    const css = readFileSync(join(WEB, "index.css"), "utf8");
    expect(css.match(/@utility sheet-group\b/g)).toHaveLength(1);
    expect(matching(/bg-shade-band p-3\b|rounded-\[10px\]/, ownSources())).toEqual([]);
  });
});

/**
 * Ticket 850 (design language 1.2): a group inside a sheet or card, a set of rows or the box that
 * holds them, is labelled by `GroupLabel`: the Label tier in muted capitals, its count on the
 * right. A page's section keeps the Heading tier.
 */
describe("one group label", () => {
  /** The Idea sheet's groups: Progress's folds, History, On GitHub and Recover's two. */
  const GROUPS = ["TicketsAndChildren", "IdeaHistory", "OnGitHub", "RecoverPane"];

  it("only GroupLabel draws capitals or the Label tier, and the Design page shows them", () => {
    const sources = sourceFiles(WEB, /\.(tsx?|css)$/).filter(
      (file) => basename(file) !== "GroupLabel.tsx" && !isDesignPage(file),
    );
    expect(matching(/\buppercase\b|(?<!-)\btext-label\b/, sources)).toEqual([]);
  });

  it("each of the Idea sheet's groups is labelled by GroupLabel, not a heading of its own", () => {
    const off = GROUPS.flatMap((name) => {
      const source = readFileSync(join(WEB, "components", `${name}.tsx`), "utf8");
      return [
        ...(/<GroupLabel\b/.test(source) ? [] : [`${name} has no GroupLabel`]),
        ...(/<h[23]\b/.test(source) ? [`${name} draws its own heading`] : []),
      ];
    });
    expect(off).toEqual([]);
  });

  it("is one token in index.css, at Caption's size and medium", () => {
    const css = readFileSync(join(WEB, "index.css"), "utf8");
    expect(css).toMatch(/--text-label: 0\.75rem;/);
    expect(css).toMatch(/--text-label--font-weight: 500;/);
    expect(css).toMatch(/--text-label--letter-spacing: 0\.05em;/);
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
    // Since ticket 850 the fold's name and count are a GroupLabel, muted as a whole.
    expect(fold).toMatch(/<GroupLabel count=/);
    expect(readFileSync(join(WEB, "components", "GroupLabel.tsx"), "utf8")).toMatch(
      /\btext-muted-foreground\b/,
    );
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

/**
 * Ticket 837, part B (design language 2.4): one row recipe. `Item`'s `size="row"` holds a row's
 * geometry, its title and meta line read it, and `ListRow` is the list item, the whole row one
 * link or button with `asChild`; no list builds a row of its own.
 */
describe("one row recipe", () => {
  const item = readFileSync(join(VENDORED, "item.tsx"), "utf8");
  const outsideListRow = () =>
    ownSources().filter((file) => basename(file) !== "ListRow.tsx");

  it("a row's geometry is Item's row size: its bleed, its height and its touch height", () => {
    const row = /\brow: "([^"]*)"/.exec(item)?.[1]?.split(/\s+/) ?? [];
    expect(row).toEqual(
      expect.arrayContaining(["-mx-2", "px-2", "min-h-9", "pointer-coarse:min-h-11"]),
    );
  });

  it("a row's title and meta line take the row's look from it", () => {
    expect(item).toMatch(/group-data-\[size=row\]\/item:font-normal/);
    expect(item).toMatch(/group-data-\[size=row\]\/item:text-xs/);
  });

  it("no list hand-rolls a whole-row target or keeps ListRowTitle", () => {
    expect(
      matching(/-mx-2\b|w-\[calc\(100%\+1rem\)\]|\bListRowTitle\b/, outsideListRow()),
    ).toEqual([]);
  });

  it("no row sets its own title weight or meta size", () => {
    expect(
      matching(
        /<ItemDescription\b[^>]*\btext-xs\b|<ItemTitle\b[^>]*\bfont-normal\b/,
        ownSources(),
      ),
    ).toEqual([]);
  });

  it("only ListRow, the Design page and Settings' Stage rows render a bare Item", () => {
    const bare = outsideListRow().filter(
      (file) =>
        !/^(Design.*|SettingsPage)\.tsx$/.test(basename(file)) &&
        /<Item\b/.test(readFileSync(file, "utf8")),
    );
    expect(bare.map((file) => basename(file))).toEqual([]);
  });
});
