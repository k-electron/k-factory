import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const WEB = join(import.meta.dirname, "..", "web", "src");
/** shadcn/ui's own files, kept as the registry ships them. */
const VENDORED = join(WEB, "components", "ui");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Each line of the web's own source that matches `pattern`, as "file:line". */
function offenders(pattern: RegExp): string[] {
  return sourceFiles(WEB)
    .filter((file) => !file.startsWith(VENDORED))
    .flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, index) =>
          pattern.test(line) ? [`${relative(WEB, file)}:${index + 1}`] : [],
        ),
    );
}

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
