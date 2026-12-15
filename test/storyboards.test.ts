import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { storyboardMisfits } from "./storyboard-index.ts";

/**
 * Tickets 284 and 293 (ADR 0048): the Storyboard index, the Storyboard files and their walks
 * hold to one another, strictly. Every index row links a written file by the pattern, every
 * Storyboard has an index row, every built Intent's Storyboard has its walk, every walk has its
 * Storyboard, and only a row under Future Storyboards, an Intent not built yet, goes unwalked.
 */
const ROOT = join(import.meta.dirname, "..");
const STORYBOARDS = join(ROOT, "docs", "storyboards");

const INDEX = `
## Intents

| #   | Job       | Intent         | Storyboard                         | Drawn in |
| --- | --------- | -------------- | ---------------------------------- | -------- |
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
};

describe("the Storyboard index check", () => {
  it("passes when files, rows and walks pair up", () => {
    expect(storyboardMisfits(FITS)).toEqual([]);
  });

  it("fails for a Storyboard with no walk", () => {
    expect(storyboardMisfits({ ...FITS, walks: [] })).toEqual([
      "18-look-it-over.md has no walk: e2e/storyboard-18-look-it-over.spec.ts",
    ]);
  });

  it("fails for a built Intent's row whose Storyboard isn't written (ticket 293)", () => {
    const index = INDEX.replace(
      "| 18  | Configure",
      "| 1   | Check     | Catch up       | [01-catch-up.md](01-catch-up.md)   | #285     |\n| 18  | Configure",
    );
    expect(storyboardMisfits({ ...FITS, index })).toEqual([
      "Intent 1 is built but its Storyboard isn't written: docs/storyboards/01-catch-up.md",
    ]);
  });

  it("fails for a built Intent with a Storyboard but no walk, with no way to defer it", () => {
    const index = INDEX.replace(
      "| 18  | Configure",
      "| 1   | Check     | Catch up       | [01-catch-up.md](01-catch-up.md)   | #285     |\n| 18  | Configure",
    );
    expect(
      storyboardMisfits({ ...FITS, index, files: [...FITS.files, "01-catch-up.md"] }),
    ).toEqual(["01-catch-up.md has no walk: e2e/storyboard-01-catch-up.spec.ts"]);
  });

  it("lets a future Storyboard go without a walk, and fails one that is walked: it is built", () => {
    expect(storyboardMisfits(FITS)).toEqual([]);
    expect(
      storyboardMisfits({
        ...FITS,
        walks: [...FITS.walks, "storyboard-19-be-told.spec.ts"],
      }),
    ).toEqual([
      "19-be-told.md is walked, so it is built: move its row from Future Storyboards to Intents",
    ]);
  });

  it("fails for a future Storyboard's row whose file isn't written", () => {
    expect(storyboardMisfits({ ...FITS, files: ["18-look-it-over.md"] })).toEqual([
      "Intent 19 is a future Storyboard but isn't written: docs/storyboards/19-be-told.md",
    ]);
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
      "| 18  | Configure",
      "| 1   | Check     | Catch up       | [1-Catch-up.md](1-Catch-up.md)     | #285     |\n| 18  | Configure",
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
      }),
    ).toEqual([]);
  });
});
