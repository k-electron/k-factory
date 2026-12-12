import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

/**
 * Ticket 296 (ADR 0049): every docs screenshot is shown by a page and is small enough for a
 * phone to load. `pnpm docs:screenshots` makes the pictures; this keeps the folder honest.
 */
const REPO = join(import.meta.dirname, "..");

/** The largest a docs screenshot may be, in bytes, unless its scene's spec says otherwise. */
const MAX_BYTES = 200 * 1024;

/** The pages that show screenshots: README.md, `docs/*.md` and everything under `docs/guide/`. */
function pages(root: string): string[] {
  const markdown = (dir: string, deep: boolean): string[] =>
    existsSync(dir)
      ? readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
          const path = join(dir, entry.name);
          if (entry.isDirectory()) return deep ? markdown(path, true) : [];
          return entry.name.endsWith(".md") ? [path] : [];
        })
      : [];
  const readme = join(root, "README.md");
  return [
    ...(existsSync(readme) ? [readme] : []),
    ...markdown(join(root, "docs"), false),
    ...markdown(join(root, "docs", "guide"), true),
  ];
}

/** Every picture a page shows, as an absolute path: Markdown images, `<img src>`, `<source srcset>`. */
function shown(page: string): string[] {
  const text = readFileSync(page, "utf8");
  const targets = [
    ...text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g),
    ...text.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g),
    ...text.matchAll(/<source\b[^>]*\bsrcset="([^"]+)"/g),
  ].flatMap((match) =>
    (match[1] ?? "").split(",").map((part) => part.trim().split(/\s+/)[0] ?? ""),
  );
  return targets
    .filter((target) => target !== "" && !/^[a-z]+:/i.test(target))
    .map((target) => resolve(dirname(page), decodeURI(target.split("#")[0] ?? "")));
}

/** What is wrong with `root`'s `docs/screenshots/`, one line per file, saying how to fix it. */
function screenshotProblems(root: string): string[] {
  const folder = join(root, "docs", "screenshots");
  if (!existsSync(folder)) return [];
  const files = readdirSync(folder).filter((name) => !name.startsWith("."));
  const onPages = new Set(pages(root).flatMap(shown));
  return files.flatMap((name) => {
    const path = join(folder, name);
    const where = relative(root, path);
    const problems: string[] = [];
    if (!onPages.has(path)) {
      problems.push(
        `${where} is shown by no page: show it in README.md, docs/guide/ or docs/*.md, or drop its scene and delete it`,
      );
    }
    const bytes = statSync(path).size;
    if (bytes > MAX_BYTES) {
      problems.push(
        `${where} is ${Math.round(bytes / 1024)} KB, over the ${MAX_BYTES / 1024} KB limit: crop its scene or show less`,
      );
    }
    return problems;
  });
}

const plantedRoots: string[] = [];
afterAll(() => {
  for (const root of plantedRoots) rmSync(root, { recursive: true, force: true });
});

/** A throwaway repo with `files`, each a path and its contents. */
function planted(files: Record<string, string | Buffer>): string {
  const root = mkdtempSync(join(tmpdir(), "kf-docs-"));
  plantedRoots.push(root);
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), contents);
  }
  return root;
}

describe("docs screenshots", () => {
  it("every file in docs/screenshots/ is shown by a page and is under the size limit", () => {
    expect(screenshotProblems(REPO)).toEqual([]);
  });

  it("a screenshot no page shows fails, naming the file and how to fix it", () => {
    const root = planted({
      "README.md": "# Planted\n",
      "docs/screenshots/stray-light.png": "png",
    });
    expect(screenshotProblems(root)).toEqual([
      "docs/screenshots/stray-light.png is shown by no page: show it in README.md, docs/guide/ or docs/*.md, or drop its scene and delete it",
    ]);
  });

  it("a screenshot only mentioned in prose, not shown, still fails", () => {
    const root = planted({
      "README.md": "See docs/screenshots/stray-light.png for the board.\n",
      "docs/screenshots/stray-light.png": "png",
    });
    expect(screenshotProblems(root)).toHaveLength(1);
  });

  it("a screenshot shown by README's <picture>, a guide page's image or a docs page's <img> passes", () => {
    const root = planted({
      "README.md":
        '<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/board-dark.png">\n  <img alt="The board" src="docs/screenshots/board-light.png" width="320">\n</picture>\n',
      "docs/guide/check.md": "![Waiting](../screenshots/waiting-light.png)\n",
      "docs/setup.md": '<img src="screenshots/setup-light.png" alt="Setup">\n',
      "docs/screenshots/board-dark.png": "png",
      "docs/screenshots/board-light.png": "png",
      "docs/screenshots/waiting-light.png": "png",
      "docs/screenshots/setup-light.png": "png",
    });
    expect(screenshotProblems(root)).toEqual([]);
  });

  it("a screenshot over 200 KB fails, naming its size", () => {
    const root = planted({
      "README.md": "![Board](docs/screenshots/board-light.png)\n",
      "docs/screenshots/board-light.png": Buffer.alloc(MAX_BYTES + 1024),
    });
    expect(screenshotProblems(root)).toEqual([
      "docs/screenshots/board-light.png is 201 KB, over the 200 KB limit: crop its scene or show less",
    ]);
  });
});
