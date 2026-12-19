import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { offenders, sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 858 (design language 3.8): a long scroll area fades its foot, by the smaller of 12% and
 * 40 px, and the fade clears over the last stretch of scroll. One utility, `scroll-fade`: a mask
 * whose last stop's alpha a scroll-driven animation raises, where the browser has one and the
 * Owner's device doesn't ask for reduced motion; a static fade otherwise. No script listens.
 */
const CSS = readFileSync(join(WEB, "index.css"), "utf8");
const COMPONENTS = join(WEB, "components");
const read = (name: string) => readFileSync(join(COMPONENTS, name), "utf8");

/** The block that opens with `opening`, up to its matching brace. */
function block(css: string, opening: string): string {
  const at = css.indexOf(opening);
  if (at < 0) return "";
  let depth = 0;
  let end = css.indexOf("{", at);
  do {
    if (css[end] === "{") depth++;
    if (css[end] === "}") depth--;
    end++;
  } while (depth > 0 && end < css.length);
  return css.slice(at, end);
}

describe("long scroll areas fade at their foot (ticket 858)", () => {
  const utility = block(CSS, "@utility scroll-fade");

  it("is one utility, a static fade by the smaller of 12% and 40 px", () => {
    expect(CSS.match(/@utility scroll-fade\b/g)).toHaveLength(1);
    expect(utility).toMatch(/min\(12%,\s*40px\)/);
    expect(utility).toMatch(/mask-image:\s*linear-gradient\(/);
    expect(CSS).toMatch(/@property --scroll-fade-alpha\s*\{[^}]*initial-value:\s*0/);
  });

  it("clears by scroll, only where the browser can and motion isn't reduced", () => {
    const scrolled = block(utility, "@supports (animation-timeline: scroll())");
    expect(scrolled).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(scrolled).toMatch(/animation-timeline:\s*scroll\(self block\)/);
    expect(scrolled).toMatch(/animation-range:\s*calc\(100% - 40px\) 100%/);
    expect(utility.replace(scrolled, "")).not.toMatch(/animation/);
    expect(block(CSS, "@keyframes scroll-fade-clear")).toMatch(
      /--scroll-fade-alpha:\s*1/,
    );
  });

  it("fades the sheets, the folder rows and Recover's Changed files", () => {
    expect(
      read("AppSheet.tsx").match(
        /overflow-y-auto[^"]*scroll-fade|scroll-fade[^"]*overflow-y-auto/g,
      ),
    ).toHaveLength(2);
    expect(read("FolderPicker.tsx")).toMatch(
      /data-slot="folder-rows"\s+className="[^"]*\bscroll-fade\b/,
    );
    expect(read("RecoverPane.tsx")).toMatch(
      /aria-label="Changed files"\s+className="[^"]*\bscroll-fade\b/,
    );
  });

  it("leaves the Chat view, pages, pickers and the terminal alone", () => {
    for (const name of [
      "ChatView.tsx",
      "PageMain.tsx",
      "DesignPage.tsx",
      "PipelinePanel.tsx",
      "ui/combobox.tsx",
      "ui/select.tsx",
      "ui/dropdown-menu.tsx",
      "TerminalPage.tsx",
    ])
      expect(read(name), name).not.toMatch(/\bscroll-fade\b/);
  });

  it("listens to no scroll for it", () => {
    const faded = ["AppSheet.tsx", "FolderPicker.tsx", "RecoverPane.tsx"].map((name) =>
      join(COMPONENTS, name),
    );
    expect(offenders(/onScroll|["']scroll["']/, faded)).toEqual([]);
    expect(offenders(/scroll-fade/, sourceFiles(WEB, /\.ts$/))).toEqual([]);
  });
});
