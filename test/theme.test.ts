import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { offenders as matching, sourceFiles, WEB } from "./sources.ts";

/** shadcn/ui's own files, kept as the registry ships them. */
const VENDORED = join(WEB, "components", "ui");

/** Each line of the web's own source that matches `pattern`, as "file:line". */
const offenders = (pattern: RegExp) =>
  matching(
    pattern,
    sourceFiles(WEB, /\.tsx?$/).filter((file) => !file.startsWith(VENDORED)),
  );

describe("colours come from the theme's tokens", () => {
  it("no web source has a hex colour", () => {
    expect(offenders(/#[0-9a-fA-F]{3,8}\b/)).toEqual([]);
  });

  it("no web source uses a Tailwind palette colour", () => {
    const palette =
      /\b(?:bg|text|border|ring|fill|stroke|outline|from|via|to|decoration|shadow)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b/;
    expect(offenders(palette)).toEqual([]);
  });
});
