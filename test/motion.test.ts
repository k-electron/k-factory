import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Ticket 187: only transform and opacity move, and reduced motion fades rather than cutting
 * (design language §1.6, ADR 0029). Scans all of the web's source, shadcn's files included.
 */
const WEB = join(import.meta.dirname, "..", "web", "src");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(entry.name) ? [path] : [];
  });
}

/** Each line of the web's source that matches `pattern`, as "file:line". */
function offenders(pattern: RegExp, files = sourceFiles(WEB)): string[] {
  return files.flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, index) =>
        pattern.test(line) ? [`${relative(WEB, file)}:${index + 1}`] : [],
      ),
  );
}

const LAYOUT = "width|height|top|left|right|bottom|margin|padding|inset";

describe("only transform, opacity and colour move", () => {
  it("nothing transitions all its properties", () => {
    expect(offenders(/\btransition-all\b|transition:\s*all\b/)).toEqual([]);
  });

  it("no transition names a layout property", () => {
    expect(offenders(new RegExp(`transition-\\[[^\\]]*\\b(?:${LAYOUT})\\b`))).toEqual([]);
  });

  it("no script animates a layout property", () => {
    expect(offenders(new RegExp(`\\.animate\\(.*\\b(?:${LAYOUT}):`))).toEqual([]);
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
  });
});
