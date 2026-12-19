import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  COLOUR_ROLES,
  ELEVATION_LEVELS,
  ICON_ROWS,
  MOTION_TOKENS,
  motionProperties,
  SPECIMEN_SECTIONS,
} from "../web/src/designLanguage.ts";
import { STATUS } from "../web/src/status.ts";
import { offenders, sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 201: the Design page in Settings shows the design language as the app renders it, from
 * the app's own tokens and components. Nothing it shows is a value written into it: it names
 * tokens and reads what they come to in the browser, so a change to a token shows there at once.
 */
const CSS = readFileSync(join(WEB, "index.css"), "utf8");
const DOC = readFileSync(
  join(import.meta.dirname, "..", "docs", "design-language.md"),
  "utf8",
);

/** The specimen's own source: the page, its sections and what it names. */
const SPECIMEN = sourceFiles(WEB, /^(Design.*\.tsx|designLanguage\.ts)$/);

/** Every custom property index.css sets anywhere, without its leading dashes. */
const DEFINED = new Set(
  [...CSS.matchAll(/(?:^|[\s;{])--([\w-]+)\s*:/g)].map(([, name = ""]) => name),
);

/** The custom properties the light rule sets: every colour the app has, by name. */
function lightTokens(): string[] {
  return tokensOf(/\n:root[,\s][^{]*\{/);
}

/** The custom properties the first rule `opening` finds sets, by name. */
function tokensOf(opening: RegExp): string[] {
  const start = CSS.search(opening);
  const body = CSS.slice(start, CSS.indexOf("\n}", start + 1)).replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  return [...body.matchAll(/--([\w-]+):/g)].map(([, name = ""]) => name);
}

describe("the Design page copies no value", () => {
  it("has a source to scan", () => {
    expect(SPECIMEN.length).toBeGreaterThan(1);
  });

  it("writes no colour, duration, curve or length of its own", () => {
    const copied = {
      colour: offenders(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/, SPECIMEN),
      duration: offenders(/(?<![\w-])\d+(?:\.\d+)?\s?m?s\b/, SPECIMEN),
      curve: offenders(/cubic-bezier\(/, SPECIMEN),
      // A Tailwind step such as `gap-1` is a token; `13px` or `0.8rem` would be a value.
      length: offenders(/(?<![\w-])\d+(?:\.\d+)?\s?(?:px|rem|em)\b/, SPECIMEN),
    };
    expect(copied).toEqual({ colour: [], duration: [], curve: [], length: [] });
  });

  it("names only tokens the app defines", () => {
    const named = [
      ...COLOUR_ROLES.flatMap((role) => role.tokens),
      ...MOTION_TOKENS.flatMap(motionProperties),
      ...ELEVATION_LEVELS.map((level) => `elevation-${level}`),
    ];
    expect(named.filter((token) => !DEFINED.has(token))).toEqual([]);
  });

  it("gives every colour the app defines a role, once", () => {
    const roles = COLOUR_ROLES.flatMap((role) => role.tokens);
    // The radius is a shape, the wash alpha a strength, an elevation a depth, and shadcn's
    // sidebar tokens colour no component the app uses.
    const colours = lightTokens().filter(
      (token) =>
        !["radius", "decor-wash-alpha"].includes(token) &&
        !token.startsWith("sidebar") &&
        !token.startsWith("elevation-"),
    );
    expect([...roles].sort()).toEqual([...new Set(colours)].sort());
  });
});

describe("the Design page's Light inside a dark page", () => {
  it("gets every token from the light rule, since one set only in .dark would leak into it", () => {
    const dark = tokensOf(/\n\.dark \{/);
    const light = new Set(lightTokens());
    expect(dark).toContain("background");
    expect(dark.filter((token) => !light.has(token))).toEqual([]);
  });
});

describe("the Design page follows the design language's numbers", () => {
  it("has a section for each of the doc's, in order, under the doc's own names", () => {
    const headings = [...DOC.matchAll(/^### (\d+\.\d+) (.+?)(?: \([\d, ]+\))?$/gm)].map(
      ([, number, name]) => `${number} ${name}`,
    );
    expect(SPECIMEN_SECTIONS.map((s) => `${s.number} ${s.name}`)).toEqual(headings);
  });
});

describe("the Design page's icon table (ticket 439)", () => {
  /** Design language 1.7's table, row by row: the thing, and its icons, unquoted. */
  function docIconRows(): { thing: string; icons: string[] }[] {
    const start = DOC.indexOf("### 1.7 Icons");
    const section = DOC.slice(start, DOC.indexOf("\n## ", start));
    return section
      .split("\n")
      .filter((line) => line.startsWith("| ") && !/^\| (Thing|-)/.test(line))
      .map((line) => {
        const [thing = "", icons = ""] = line
          .split("|")
          .slice(1, 3)
          .map((cell) => cell.trim());
        return {
          thing,
          icons: icons.split(" / ").map((each) => each.replaceAll("`", "")),
        };
      });
  }

  it("reads the doc's table", () => {
    expect(docIconRows().length).toBeGreaterThan(10);
  });

  it("shows every row of the doc's table, in its order, with the same names and icons", () => {
    expect(ICON_ROWS.map(({ thing, icons }) => ({ thing, icons: [...icons] }))).toEqual(
      docIconRows(),
    );
  });
});

describe("the Design page shows each shared piece (ticket 837)", () => {
  const source = SPECIMEN.map((file) => readFileSync(file, "utf8")).join("\n");

  it("folds its Collapsible with the app's one fold trigger", () => {
    expect(source).toMatch(/<FoldTrigger\b/);
  });

  it("draws a group inside a sheet with sheet-group", () => {
    expect(source).toMatch(/\bsheet-group\b/);
  });

  it("labels the group with GroupLabel and its count (ticket 850)", () => {
    expect(source).toMatch(/<GroupLabel\b[^>]*\bcount=/);
  });

  it("draws a list's row as a ListRow, a whole-row link with an action beside it", () => {
    expect(source).toMatch(/<ListRow\b[^>]*\basChild\b/);
    expect(source).toMatch(/<ListRow\b[^>]*\baction=/);
  });
});

describe("the Design page shows a row's hover, busy and problem (ticket 840)", () => {
  const source = SPECIMEN.map((file) => readFileSync(file, "utf8")).join("\n");

  it("draws its whole-row target as a ListRow, which Item makes pressable", () => {
    expect(readFileSync(join(WEB, "components", "ui", "item.tsx"), "utf8")).toMatch(
      /\[a\]:pressable \[button\]:pressable/,
    );
    expect(source).toMatch(/<ListRow\b[^>]*\basChild\b/);
  });

  it("draws busy buttons with the app's own HostButton, one with a leading icon", () => {
    expect(source).toMatch(/<HostButton\b[^>]*\bbusy\b[^>]*>\s*<RotateCcw \/>/);
    expect(source).not.toMatch(/aria-busy/);
  });
});

describe("a row's fix opens a small dialog, and fill says a row needs fixing (ticket 853)", () => {
  const source = SPECIMEN.map((file) => readFileSync(file, "utf8")).join("\n");
  const listRow = readFileSync(join(WEB, "components", "ListRow.tsx"), "utf8");
  const row = (name: string) =>
    DOC.split("\n").find((line) => line.startsWith(`| ${name} `));

  it("draws a row's problem with RowFix, its one fix inside", () => {
    expect(source).toMatch(/<RowFix\b[\s\S]*?<HostButton\b[\s\S]*?<\/RowFix>/);
    expect(source).not.toMatch(/RowProblem/);
  });

  it("opens the fix in the app's sheet at its small size, never a Popover", () => {
    expect(listRow).toMatch(/<AppSheetContent small\b/);
    expect(listRow).not.toMatch(/Popover/);
  });

  it("keeps the Popover for a glanceable value's detail, and gives a row's fix to the Dialog", () => {
    expect(row("Popover")).toMatch(/anything the Owner must act on/);
    expect(row("Popover")).not.toMatch(/fix/);
    expect(row("Dialog")).toMatch(/a row's problem with its one fix/);
  });

  it("says a row's button is filled when its row has a problem, outline when it only goes elsewhere", () => {
    expect(DOC).toMatch(/filled when its row has a problem to fix/);
  });
});

describe("the Design page shows a stat tile (ticket 851)", () => {
  const source = SPECIMEN.map((file) => readFileSync(file, "utf8")).join("\n");

  it("draws it as Home does: a quiet block with its figure, status word and inked line", () => {
    expect(source).toMatch(/className=\{TILE\}/);
    expect(source).toMatch(/<Figure\b/);
    expect(source).toMatch(/<Ink\b/);
  });
});

describe("the Design page shows a long list's foot fading (ticket 858)", () => {
  const source = SPECIMEN.map((file) => readFileSync(file, "utf8")).join("\n");

  it("draws a list that scrolls in its own box with scroll-fade", () => {
    expect(source).toMatch(/className="[^"]*\boverflow-y-auto\b[^"]*\bscroll-fade\b/);
  });
});

describe("the design language's Status table (ticket 836)", () => {
  /** Design language 2.2's Status table, row by row: the label, its colour role and its mark. */
  function docStatusRows(): { label: string; role: string; mark: string | null }[] {
    const start = DOC.indexOf("| State ");
    const table = DOC.slice(start, DOC.indexOf("\n\n", start));
    return table
      .split("\n")
      .filter((line) => line.startsWith("| ") && !/^\| (State|-)/.test(line))
      .map((line) => {
        const [label = "", role = "", mark = ""] = line
          .split("|")
          .slice(1, 4)
          .map((cell) => cell.trim().replaceAll("`", ""));
        return { label, role, mark: mark === "—" ? null : mark };
      });
  }

  it("lists every state of the set, in its order, with its label, colour role and mark", () => {
    expect(docStatusRows()).toEqual(
      Object.values(STATUS).map(({ label, role, mark }) => ({ label, role, mark })),
    );
  });

  it("colours each state with one of 1.1's roles", () => {
    const roles = COLOUR_ROLES.map((role) => role.name);
    for (const { label, role } of Object.values(STATUS))
      expect(roles, label).toContain(role);
  });

  it("is what the Design page's badges are drawn from", () => {
    const components = readFileSync(
      join(WEB, "components", "DesignComponents.tsx"),
      "utf8",
    );
    expect(components).toMatch(/<StatusBadge\b/);
    expect(components).toMatch(/\bSTATUS\b/);
  });
});

describe("the Design page shows the spacing tokens (ticket 857)", () => {
  const source = SPECIMEN.map((file) => readFileSync(file, "utf8")).join("\n");

  it("measures card padding and the grid gap with the tokens, at this screen's step", () => {
    expect(source).toMatch(/name: "Inside a card[^"]*",\s*className: "[^"]*\bw-card\b/);
    expect(source).toMatch(
      /name: "Between cards in a grid[^"]*",\s*className: "[^"]*\bw-grid\b/,
    );
  });
});
