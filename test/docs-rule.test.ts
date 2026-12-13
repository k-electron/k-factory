import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** The repo's root, where the docs the rule is wired through live. */
const ROOT = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const DOCS_RULE = "docs/agents/docs.md";

/** The `## ` headings of a Markdown file, in order. */
const headings = (path: string) =>
  read(path)
    .split("\n")
    .filter((line) => line.startsWith("## "))
    .map((line) => line.slice(3).trim());

/** The lines of a Markdown file from `heading` to the next heading of its level. */
function section(path: string, heading: string): string {
  const lines = read(path).split("\n");
  const start = lines.indexOf(heading);
  if (start < 0) return "";
  /** How many `#` open a heading line, or 0 for any other line. */
  const depth = (line: string) => /^#+(?= )/.exec(line)?.[0].length ?? 0;
  const level = depth(heading);
  const end = lines.findIndex(
    (line, index) => index > start && depth(line) > 0 && depth(line) <= level,
  );
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n");
}

describe("the docs rule reaches every step (ADR 0049)", () => {
  it("docs/agents/docs.md has a section for each step, from the grill to the retro", () => {
    expect(existsSync(join(ROOT, DOCS_RULE))).toBe(true);
    const steps = headings(DOCS_RULE).map((heading) => heading.split(" (")[0]);
    for (const step of [
      "Grill",
      "Spec",
      "Tickets",
      "PR",
      "Code review",
      "Checks",
      "Merge",
      "Retro",
      "Public text",
    ]) {
      expect(steps).toContain(step);
    }
  });

  it("the merge step clears up the branch and worktree in the same breath", () => {
    const merge = section(DOCS_RULE, "## Merge");
    expect(merge).toMatch(/branch/);
    expect(merge).toMatch(/worktree/);
  });

  it("CLAUDE.md, AGENTS.md and CONTRIBUTING.md point every session at it", () => {
    expect(section("CLAUDE.md", "### Docs")).toContain(DOCS_RULE);
    expect(read("AGENTS.md")).toContain(DOCS_RULE);
    expect(section("CONTRIBUTING.md", "## Docs")).toContain(DOCS_RULE);
  });

  it("the PR template carries the pr skill's headings and a Docs line under Evidence", () => {
    const template = ".github/pull_request_template.md";
    expect(existsSync(join(ROOT, template))).toBe(true);
    expect(headings(template)).toEqual(["Summary", "Evidence", "Merge Danger"]);
    expect(section(template, "## Evidence")).toMatch(/\*\*Docs:\*\*/);
  });

  it("the retros ask whether the docs drifted", () => {
    expect(section(DOCS_RULE, "## Retro")).toMatch(/did the docs drift\?/);
    expect(read("docs/retros/README.md")).toMatch(/did the docs drift\?/);
  });
});
