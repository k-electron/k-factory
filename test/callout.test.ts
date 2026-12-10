import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { offenders, sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 205 (design language §3.10): a failed action shows as a Callout at its control, never
 * as a box in the page's flow. Page notices keep their words of their own around a reason.
 */
const BANNED = {
  /** The in-flow box that #170 used for every failure. */
  errorAlert: /\bErrorAlert\b/,
  /** A failure's words alone as an element's content: the shape of an in-flow error box. */
  bareError: /(?:>|^)\s*\{\s*[\w.]*[eE]rror\s*\}\s*(?:<|$)/,
};

const breaches = (files: string[]) => ({
  errorAlert: offenders(BANNED.errorAlert, files),
  bareError: offenders(BANNED.bareError, files),
});

describe("a failed action is a Callout", () => {
  it("no web source shows a failure in the page's flow", () => {
    // The Callout itself is the one place a failure's words stand alone.
    const files = sourceFiles(WEB, /\.tsx$/).filter(
      (file) => !file.endsWith("Callout.tsx"),
    );
    expect(breaches(files)).toEqual({
      errorAlert: [],
      bareError: [],
    });
  });

  it("the checks catch each way an error box comes back", () => {
    const dir = mkdtempSync(join(tmpdir(), "callout-"));
    writeFileSync(
      join(dir, "planted.tsx"),
      [
        'import { ErrorAlert } from "./ErrorAlert";',
        "<AlertDescription>{error}</AlertDescription>",
        "        {saving.error}",
        "<Callout error={saving.error}><Input /></Callout>",
        "<p>Can't read the version: {error}</p>",
      ].join("\n"),
    );
    const found = breaches(sourceFiles(dir, /\.tsx$/));
    expect(found.errorAlert).toHaveLength(1);
    expect(found.bareError).toHaveLength(2);
  });
});
