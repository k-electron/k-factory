import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { storyboardMisfits } from "./storyboard-index.ts";

/**
 * Ticket 284 (ADR 0048): the Storyboard index, the Storyboard files and their walks hold to one
 * another. Every Storyboard has an index row and a walk, every walk has its Storyboard, and
 * every index row links a file by the pattern. A row may link a Storyboard not written yet,
 * and a built Intent's walk may wait for the ticket named below; ticket 293 makes it strict.
 */
const ROOT = join(import.meta.dirname, "..");
const STORYBOARDS = join(ROOT, "docs", "storyboards");

/**
 * Built Intents whose walk comes in its own ticket, after their Storyboard is drawn. Each walk
 * ticket takes its Intents off this list as it adds their walks.
 */
const WALKS_TO_COME: Record<number, number> = {
  ...Object.fromEntries([1, 2, 3, 4].map((intent) => [intent, 289])),
  ...Object.fromEntries([5, 6, 7, 8, 9].map((intent) => [intent, 290])),
  ...Object.fromEntries([10, 11, 12, 13].map((intent) => [intent, 291])),
  ...Object.fromEntries([14, 15, 16, 17].map((intent) => [intent, 292])),
};

const INDEX = `
## Intents

| #   | Job       | Intent         | Storyboard                         | Drawn in |
| --- | --------- | -------------- | ---------------------------------- | -------- |
| 1   | Check     | Catch up       | [01-catch-up.md](01-catch-up.md)   | #285     |
| 18  | Configure | Look it over   | [18-look-it-over.md](18-look-it-over.md) | #284 |

## Future Storyboards

| #   | Job     | Intent        | Storyboard                         | Drawn in |
| --- | ------- | ------------- | ---------------------------------- | -------- |
| 19  | Check   | Be told       | [19-be-told.md](19-be-told.md)     | #285     |
`;

const FITS = {
  index: INDEX,
  files: ["18-look-it-over.md", "19-be-told.md"],
  walks: ["storyboard-18-look-it-over.spec.ts"],
  walksToCome: {},
};

describe("the Storyboard index check", () => {
  it("passes when files, rows and walks pair up, a row's file not written yet included", () => {
    expect(storyboardMisfits(FITS)).toEqual([]);
  });

  it("fails for a Storyboard with no walk", () => {
    expect(storyboardMisfits({ ...FITS, walks: [] })).toEqual([
      "18-look-it-over.md has no walk: e2e/storyboard-18-look-it-over.spec.ts",
    ]);
  });

  it("lets a built Intent's walk wait for the ticket that adds it", () => {
    expect(
      storyboardMisfits({ ...FITS, files: [...FITS.files, "01-catch-up.md"] }),
    ).toEqual(["01-catch-up.md has no walk: e2e/storyboard-01-catch-up.spec.ts"]);
    expect(
      storyboardMisfits({
        ...FITS,
        files: [...FITS.files, "01-catch-up.md"],
        walksToCome: { 1: 289 },
      }),
    ).toEqual([]);
  });

  it("fails for a walk with no Storyboard", () => {
    expect(
      storyboardMisfits({
        ...FITS,
        walks: [...FITS.walks, "storyboard-01-catch-up.spec.ts"],
      }),
    ).toEqual(["storyboard-01-catch-up.spec.ts walks no Storyboard: 01-catch-up.md"]);
  });

  it("fails for a Storyboard with no index row", () => {
    expect(
      storyboardMisfits({
        ...FITS,
        files: [...FITS.files, "07-start-an-idea.md"],
        walks: [...FITS.walks, "storyboard-07-start-an-idea.spec.ts"],
      }),
    ).toEqual(["07-start-an-idea.md has no row in the index"]);
  });

  it("fails for an index row whose file name doesn't follow the pattern", () => {
    const index = INDEX.replace(
      "[01-catch-up.md](01-catch-up.md)",
      "[1-Catch-up.md](1-Catch-up.md)",
    );
    expect(storyboardMisfits({ ...FITS, index })).toEqual([
      "Intent 1's row links 1-Catch-up.md, not 01-<slug>.md",
    ]);
  });
});

describe("the Storyboards in the repo", () => {
  it("hold to their index and their walks", () => {
    const files = readdirSync(STORYBOARDS).filter(
      (name) => name.endsWith(".md") && !["README.md", "template.md"].includes(name),
    );
    const walks = readdirSync(join(ROOT, "e2e")).filter((name) =>
      name.startsWith("storyboard-"),
    );
    expect(
      storyboardMisfits({
        index: readFileSync(join(STORYBOARDS, "README.md"), "utf8"),
        files,
        walks,
        walksToCome: WALKS_TO_COME,
      }),
    ).toEqual([]);
  });
});
