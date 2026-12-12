import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SPECIMEN_PARTS, SPECIMEN_SECTIONS } from "../web/src/designLanguage.ts";
import { goToBy, sectionsByPart, sectionsMatching } from "../web/src/pageSections.ts";

/**
 * Ticket 266: the Design page's sections each have an address, and its Sections index lists
 * them by part, filtered as the Owner types, from the page's own list of sections, so a new
 * section shows there with nothing else to keep.
 */
const DOC = readFileSync(
  join(import.meta.dirname, "..", "docs", "design-language.md"),
  "utf8",
);

const SOME = [
  { number: "1.1", name: "Colour roles" },
  { number: "1.6", name: "Motion" },
  { number: "3.1", name: "Navigation and wayfinding" },
  { number: "3.10", name: "Situational feedback and page notices" },
  { number: "3.11", name: "Picking a folder on the Host" },
];

const numbers = (sections: { number: string }[]) => sections.map((s) => s.number);

describe("the Sections index", () => {
  it("names the parts as the doc does, without what follows a colon", () => {
    const parts = [...DOC.matchAll(/^## (\d+)\. ([^:\n]+)/gm)]
      .map(([, number, name]) => `${number} ${name}`)
      .slice(0, 3);
    expect(SPECIMEN_PARTS.map((part) => `${part.number} ${part.name}`)).toEqual(parts);
  });

  it("lists every section of the page once, under its part, in the page's order", () => {
    const parts = sectionsByPart(SPECIMEN_SECTIONS);
    expect(parts.map((part) => part.name)).toEqual([
      "Foundations",
      "Components",
      "Patterns",
    ]);
    expect(parts.flatMap((part) => numbers(part.sections))).toEqual(
      numbers(SPECIMEN_SECTIONS),
    );
    expect(numbers(parts[1]?.sections ?? [])).toEqual(["2.1", "2.2", "2.3", "2.4"]);
  });

  it("shows a section added to the page under its part, with no list of its own", () => {
    const parts = sectionsByPart([...SOME, { number: "3.12", name: "Decoration" }]);
    expect(parts.map((part) => [part.name, numbers(part.sections)])).toEqual([
      ["Foundations", ["1.1", "1.6"]],
      ["Patterns", ["3.1", "3.10", "3.11", "3.12"]],
    ]);
  });

  it("finds a section by the start of its number", () => {
    expect(numbers(sectionsMatching(SOME, "3.1"))).toEqual(["3.1", "3.10", "3.11"]);
    expect(numbers(sectionsMatching(SOME, " 3.10 "))).toEqual(["3.10"]);
  });

  it("finds a section by any part of its name, whatever the case", () => {
    expect(numbers(sectionsMatching(SOME, "FOLDER"))).toEqual(["3.11"]);
    expect(numbers(sectionsMatching(SOME, "feedback"))).toEqual(["3.10"]);
  });

  it("shows every section with nothing typed, and none for what matches nothing", () => {
    expect(numbers(sectionsMatching(SOME, "  "))).toEqual(numbers(SOME));
    expect(sectionsMatching(SOME, "toast")).toEqual([]);
  });
});

describe("the way to a section", () => {
  it("glides within two screens, up or down", () => {
    expect(goToBy(1600, 800, false)).toBe("glide");
    expect(goToBy(-1600, 800, false)).toBe("glide");
  });

  it("cross-fades past two screens, so it never whips through the page", () => {
    expect(goToBy(1601, 800, false)).toBe("cross-fade");
    expect(goToBy(-9000, 800, false)).toBe("cross-fade");
  });

  it("cross-fades under reduced motion, however near", () => {
    expect(goToBy(100, 800, true)).toBe("cross-fade");
  });
});
