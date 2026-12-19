import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 857 (design language 1.3): space by role. A card's padding and a grid's gap are two
 * tokens that step up at the tablet and desktop widths, and no card sets a padding of its own.
 */
const CSS = readFileSync(join(WEB, "index.css"), "utf8");
const COMPONENTS = join(WEB, "components");
const read = (file: string) => readFileSync(join(COMPONENTS, file), "utf8");

/** The value `token` is set to in the rule `opening` starts, or undefined. */
function valueIn(opening: string, token: string): string | undefined {
  const start = CSS.indexOf(opening);
  if (start < 0) return undefined;
  const body = CSS.slice(start, CSS.indexOf("}", start));
  return body.match(new RegExp(`--${token}:\\s*([^;]+);`))?.[1]?.trim();
}

const PADDING = /(?<![\w-])-?(?:p|px|py|pt|pb|pl|pr|ps|pe)-(?!card\b)[\w.[\]()/-]+/;
const CARD_TAG = /<(?:Card|ButtonCard|CardHeader|CardContent|CardFooter)\b[^>]*>/g;

/** Each card's opening tag in `source`, with the text of any string constant it names. */
function cardTags(source: string): string[] {
  const constants = new Map(
    [...source.matchAll(/const ([A-Z_]+) = "([^"]*)"/g)].map(
      ([, name = "", value = ""]) => [name, value],
    ),
  );
  return [...source.matchAll(CARD_TAG)].map(([tag]) =>
    [
      tag,
      ...[...constants].filter(([name]) => tag.includes(name)).map(([, v]) => v),
    ].join(" "),
  );
}

describe("spacing by role (ticket 857)", () => {
  it("card padding is 16, 18 and 20 px, and the grid gap 8, 12 and 16 px", () => {
    expect(valueIn("@theme {", "spacing-card")).toBe("calc(var(--spacing) * 4)");
    expect(valueIn("@theme {", "spacing-grid")).toBe("calc(var(--spacing) * 2)");
    expect(valueIn("@media (width >= 48rem)", "spacing-card")).toBe(
      "calc(var(--spacing) * 4.5)",
    );
    expect(valueIn("@media (width >= 48rem)", "spacing-grid")).toBe(
      "calc(var(--spacing) * 3)",
    );
    expect(valueIn("@media (width >= 64rem)", "spacing-card")).toBe(
      "calc(var(--spacing) * 5)",
    );
    expect(valueIn("@media (width >= 64rem)", "spacing-grid")).toBe(
      "calc(var(--spacing) * 4)",
    );
  });

  it("a Card carries the card padding itself", () => {
    const card = read("ui/card.tsx");
    expect(card.match(/function Card\([\s\S]*?\n\}\n/)?.[0]).toMatch(/\bp-card\b/);
    expect(card).not.toMatch(/\bpx-6\b|\bpy-6\b/);
  });

  it("no card sets a padding of its own", () => {
    const files = sourceFiles(COMPONENTS, /\.tsx$/).filter(
      (file) => !file.endsWith("ui/card.tsx"),
    );
    const tags = files.flatMap((file) =>
      cardTags(readFileSync(file, "utf8")).map((tag) => ({ file, tag })),
    );
    expect(tags.length).toBeGreaterThan(5);
    expect(tags.filter(({ tag }) => PADDING.test(tag))).toEqual([]);
  });

  it("Home's grids and a Settings section's heading use the grid gap", () => {
    const home = read("HomePage.tsx");
    expect(home).toMatch(/"grid grid-cols-2 gap-grid"/);
    expect(home).toMatch(/"grid gap-grid md:grid-cols-2"/);
    expect(home).toMatch(/"mx-auto grid max-w-3xl gap-card"/);
    expect(read("SettingsSection.tsx")).toMatch(/max-w-2xl gap-grid\b/);
  });
});
