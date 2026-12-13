import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

/**
 * Ticket 299: the README is the repo's front page, so what it promises is checked against what
 * it repeats: its one line is package.json's description, its getting-started commands are
 * docs/setup.md's word for word, and its pictures come in light and dark.
 */
const readme = readFileSync("README.md", "utf8");
const setup = readFileSync("docs/setup.md", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { description: string };

/** The lines of every fenced `sh` block in `markdown`, comments and blank lines left out. */
function commands(markdown: string): string[] {
  const blocks = [...markdown.matchAll(/^ *```sh\n([\s\S]*?)^ *```/gm)].map(
    (m) => m[1] ?? "",
  );
  return blocks
    .flatMap((block) => block.split("\n"))
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
}

/** The section of `markdown` under the `## heading`, up to the next `## `. */
function section(markdown: string, heading: string): string {
  const start = markdown.indexOf(`\n## ${heading}\n`);
  if (start < 0) return "";
  const rest = markdown.slice(start + 1);
  const end = rest.indexOf("\n## ", 1);
  return end < 0 ? rest : rest.slice(0, end);
}

describe("the README", () => {
  test("its one line under the title is package.json's description", () => {
    const line = readme.split("\n\n")[1]?.replace(/\s+/g, " ").trim();
    expect(line).toBe(pkg.description);
  });

  test("its getting-started commands are docs/setup.md's, word for word", () => {
    const started = commands(section(readme, "Getting started"));
    expect(started.length).toBeGreaterThan(0);
    const known = new Set(commands(setup));
    expect(started.filter((line) => !known.has(line))).toEqual([]);
  });

  test("its badges link to the CI and OSV-Scanner runs on main", () => {
    for (const workflow of ["ci.yml", "osv-scanner.yml"]) {
      expect(readme).toContain(`actions/workflows/${workflow}/badge.svg?branch=main`);
      expect(readme).toContain(`actions/workflows/${workflow}?query=branch%3Amain`);
    }
  });

  test("shows the board, the Reading view and an Idea's sheet, each light and dark", () => {
    for (const scene of ["board", "reading-waiting", "idea-sheet"]) {
      expect(readme).toContain(
        `<source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/${scene}-dark.png">`,
      );
      expect(readme).toContain(`src="docs/screenshots/${scene}-light.png"`);
    }
  });

  test("names hosts only as placeholders", () => {
    const hosts = [...readme.matchAll(/https:\/\/([^/\s)"'>]+)/g)].map((m) => m[1] ?? "");
    const real = hosts.filter(
      (host) => host.includes(".ts.net") && host !== "<your-host>.<tailnet>.ts.net:8443",
    );
    expect(real).toEqual([]);
  });
});
