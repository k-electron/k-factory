import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** The Owner's working rules, which every agent reads first in AGENTS.md (ticket 386). */
const ROOT = join(import.meta.dirname, "..");
const agents = readFileSync(join(ROOT, "AGENTS.md"), "utf8");
/** AGENTS.md with its line breaks folded, so a quote may wrap across lines. */
const prose = agents.replace(/\s+/g, " ");

describe("AGENTS.md records the Owner's working rules", () => {
  it("sizes work three ways, in the Owner's words", () => {
    expect(prose).toContain(
      "a small, tightly scoped change that leaves no room to overengineer goes the direct route; work the size of a feature goes through the grill flow; larger, more complex work goes through wayfinder",
    );
    expect(prose).toContain(
      "In practice the direct route is only worth using to fix something the feature development process missed or got wrong, or for something like a config change.",
    );
  });

  it("no longer says every change runs the full grill path", () => {
    expect(prose).not.toMatch(/All work runs through/);
  });

  it("states the other working rules", () => {
    expect(prose).toMatch(/monumental/);
    expect(prose).toMatch(/worktree/);
    expect(prose).toMatch(/docs\/retros\//);
    expect(prose).toMatch(/checkable/);
  });
});
