import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { offenders, sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 840 (design language 1.5): one hover in the app, `accent`, Primer's own control hover,
 * at the `hover` timing. A row or card whose whole area is one control takes it from one utility,
 * `pressable`, which also answers a finger's press in the same colour, since a phone has no hover.
 * Only shadcn's own controls (a Button, a Toggle, a Badge and the pickers' triggers) keep the
 * hovers they come with.
 */
const COMPONENTS = join(WEB, "components");
const OWN_HOVERS = /^ui\/(button|toggle|badge|select|combobox)\.tsx$/;
const SOURCES = sourceFiles(COMPONENTS, /\.tsx$/).filter(
  (file) => !OWN_HOVERS.test(file.slice(COMPONENTS.length + 1)),
);
const CSS = readFileSync(join(WEB, "index.css"), "utf8");

describe("one hover (ticket 840)", () => {
  it("has components to scan", () => {
    expect(SOURCES.length).toBeGreaterThan(50);
  });

  it("no component sets a hover colour but accent, and none a fraction of it", () => {
    expect(offenders(/hover:bg-(?!accent\b(?!\/)|transparent\b)/, SOURCES)).toEqual([]);
  });

  it("no row or card sets accent on hover itself: it is pressable", () => {
    expect(offenders(/(?<!group-|dark:)hover:bg-accent/, SOURCES)).toEqual([]);
  });

  it("pressable is accent on hover and on a press, once, in index.css", () => {
    const rule = CSS.match(/@utility pressable \{[^}]*\}/)?.[0] ?? "";
    expect(rule).toMatch(/\bhover:bg-accent\b/);
    expect(rule).toMatch(/\bactive:bg-accent\b/);
    expect(rule).toMatch(/\btransition-colors\b/);
    expect(CSS.match(/@utility pressable\b/g)).toHaveLength(1);
  });

  it("Item's link and button rows, Needs you's rows, the Meter's trigger and ButtonCard press with it", () => {
    for (const file of ["ui/item.tsx", "NeedsYou.tsx", "Meter.tsx", "ButtonCard.tsx"])
      expect(readFileSync(join(COMPONENTS, file), "utf8"), file).toMatch(/\bpressable\b/);
  });
});
