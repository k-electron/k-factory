import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { imagesShown, isDocsPage } from "./docs-links.ts";
import { ROOT, trackedFiles } from "./sources.ts";

/**
 * Ticket 296 (ADR 0049): every docs screenshot is shown by a page and is small enough for a
 * phone to load. `pnpm docs:screenshots` makes the pictures; this keeps the folder honest.
 */

/** The largest a docs screenshot may be, in bytes: small enough for a phone to load. */
const MAX_BYTES = 200 * 1024;

/**
 * What is wrong with the files of `tracked` (repo paths, read from `root`) in
 * `docs/screenshots/`, one line per problem, saying how to fix it.
 */
function screenshotProblems(root: string, tracked: readonly string[]): string[] {
  const onPages = imagesShown(root, tracked.filter(isDocsPage));
  return tracked
    .filter((path) => path.startsWith("docs/screenshots/"))
    .flatMap((path) => {
      const problems: string[] = [];
      if (!onPages.has(path)) {
        problems.push(
          `${path} is shown by no page: show it in README.md, docs/guide/ or docs/*.md, or drop its scene and delete it`,
        );
      }
      const bytes = statSync(join(root, path)).size;
      if (bytes > MAX_BYTES) {
        problems.push(
          `${path} is ${Math.round(bytes / 1024)} KB, over the ${MAX_BYTES / 1024} KB limit: crop its scene or show less`,
        );
      }
      return problems;
    });
}

const plantedRoots: string[] = [];
afterAll(() => {
  for (const root of plantedRoots) rmSync(root, { recursive: true, force: true });
});

/** The problems in a throwaway repo of `files` (path to contents), all tracked. */
function planted(files: Record<string, string | Buffer>): string[] {
  const root = mkdtempSync(join(tmpdir(), "kf-docs-"));
  plantedRoots.push(root);
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), contents);
  }
  return screenshotProblems(root, Object.keys(files));
}

describe("docs screenshots", () => {
  it("every file in docs/screenshots/ is shown by a page and is under the size limit", () => {
    expect(screenshotProblems(ROOT, trackedFiles())).toEqual([]);
  });

  it("a screenshot no page shows fails, naming the file and how to fix it", () => {
    const problems = planted({
      "README.md": "# Planted\n",
      "docs/screenshots/stray-light.png": "png",
    });
    expect(problems).toEqual([
      "docs/screenshots/stray-light.png is shown by no page: show it in README.md, docs/guide/ or docs/*.md, or drop its scene and delete it",
    ]);
  });

  it("a screenshot only mentioned in prose, not shown, still fails", () => {
    const problems = planted({
      "README.md": "See docs/screenshots/stray-light.png for the board.\n",
      "docs/screenshots/stray-light.png": "png",
    });
    expect(problems).toHaveLength(1);
  });

  it("a screenshot shown by README's <picture>, a guide page's image or a docs page's <img> passes", () => {
    const problems = planted({
      "README.md":
        '<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/board-dark.png">\n  <img alt="The board" src="docs/screenshots/board-light.png" width="320">\n</picture>\n',
      "docs/guide/check.md": "![Waiting](../screenshots/waiting-light.png)\n",
      "docs/setup.md": '<img src="screenshots/setup-light.png" alt="Setup">\n',
      "docs/screenshots/board-dark.png": "png",
      "docs/screenshots/board-light.png": "png",
      "docs/screenshots/waiting-light.png": "png",
      "docs/screenshots/setup-light.png": "png",
    });
    expect(problems).toEqual([]);
  });

  it("a screenshot over 200 KB fails, naming its size", () => {
    const problems = planted({
      "README.md": "![Board](docs/screenshots/board-light.png)\n",
      "docs/screenshots/board-light.png": Buffer.alloc(MAX_BYTES + 1024),
    });
    expect(problems).toEqual([
      "docs/screenshots/board-light.png is 201 KB, over the 200 KB limit: crop its scene or show less",
    ]);
  });
});
