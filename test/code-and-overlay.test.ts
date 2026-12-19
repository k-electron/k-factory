import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 476 (#182): code reads one way, the terminal's font comes from its token, and dialogs
 * dim the page with one token.
 */

const read = (...path: string[]) => readFileSync(join(WEB, ...path), "utf8");
const CSS = read("index.css");

describe("one code-block style (design language 1.2, the Code style)", () => {
  it("one rule draws both Claude's Markdown code and a tool's shown text", () => {
    // A selector list naming both, so the two can't drift apart.
    expect(CSS).toMatch(/\.code-block,\s*\.markdown pre\s*\{/);
    // The Markdown block has no rule of its own for `pre` beside it.
    expect(CSS).not.toMatch(/^\s*& pre\s*\{/m);
  });

  it("the code block is the Code style: the code font at 13 px on muted, wrapping", () => {
    const rule = /\.code-block,\s*\.markdown pre\s*\{([^}]*)\}/.exec(CSS)?.[1] ?? "";
    expect(rule).toMatch(/font-family:\s*var\(--font-mono\)/);
    expect(rule).toMatch(/font-size:\s*var\(--text-code\)/);
    expect(rule).toMatch(/background:\s*var\(--muted\)/);
    expect(rule).toMatch(/@apply rounded-sm;/);
    expect(rule).toMatch(/padding:\s*0\.5rem 0\.75rem/);
    expect(rule).toMatch(/white-space:\s*pre-wrap/);
  });

  it("inline code takes the code block's 6 px radius (design language 1.5)", () => {
    const inline = /\.markdown\s*\{[\s\S]*?& code\s*\{([^}]*)\}/.exec(CSS)?.[1] ?? "";
    expect(inline).toMatch(/@apply rounded-sm;/);
  });

  it("every pre the web builds is a code block", () => {
    const found = sourceFiles(WEB, /\.tsx$/).flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/<pre\b[^>]*>/g)]
        .map(([tag]) => tag)
        .filter((tag) => !/className="code-block"/.test(tag))
        .map((tag) => `${relative(WEB, file)}: ${tag}`),
    );
    expect(found).toEqual([]);
  });
});

describe("code shows at one size, the Code style's 13 px (design language 1.2, issue 834)", () => {
  it("inline code is 13 px, as the code block is", () => {
    const inline = /\.markdown\s*\{[\s\S]*?& code\s*\{([^}]*)\}/.exec(CSS)?.[1] ?? "";
    expect(inline).toMatch(/font-size:\s*var\(--text-code\)/);
  });

  // A field the Owner types into keeps 16 px on touch (1.2), so it takes 13 px on a fine
  // pointer only; everything else in the code font is 13 px everywhere. A Figure is data, not
  // code, and takes the size of the words around it (1.2's Data style).
  it("every element in the code font takes the Code style's size", () => {
    const found = sourceFiles(WEB, /\.tsx$/)
      .filter(
        (file) => !file.includes("/components/ui/") && !file.endsWith("/Figure.tsx"),
      )
      .flatMap((file) =>
        [...readFileSync(file, "utf8").matchAll(/"([^"\n]*\bfont-mono\b[^"\n]*)"/g)]
          .map(([, classes = ""]) => classes)
          .filter(
            (classes) => !/(?:^|\s)(?:pointer-fine:)?text-code(?:\s|$)/.test(classes),
          )
          .map((classes) => `${relative(WEB, file)}: ${classes}`),
      );
    expect(found).toEqual([]);
  });
});

describe("the terminal's font comes from --font-mono (design language 1.2, ADR 0021)", () => {
  const source = read("terminalConnection.ts");

  it("reads the token rather than keeping its own list", () => {
    expect(source).toMatch(/getPropertyValue\("--font-mono"\)/);
    expect(source).not.toMatch(/Monaspace Neon/);
    expect(source).not.toMatch(/ui-monospace/);
  });
});

describe("overlays dim the page with one overlay token (design language 1.1)", () => {
  it("the token is today's dim, black at 50%", () => {
    expect(CSS).toMatch(/--overlay:\s*rgb\(0 0 0 \/ 0\.5\);/);
    expect(CSS).toMatch(/--color-overlay:\s*var\(--overlay\);/);
  });

  // The Sheet and the phone's Drawer take it too, now that ticket 404's Drawer is in.
  for (const file of ["dialog.tsx", "alert-dialog.tsx", "sheet.tsx", "drawer.tsx"]) {
    it(`${file}'s overlay uses it`, () => {
      const source = read("components", "ui", file);
      expect(source).toMatch(/-overlay"[\s\S]*?bg-overlay\b/);
      expect(source).not.toMatch(/bg-black\/50/);
    });
  }
});
