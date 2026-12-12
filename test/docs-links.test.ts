import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { gitEnv } from "../src/server/git-env.ts";
import { brokenDocLinks } from "./docs-links.ts";

/**
 * Ticket 295: every relative link, `#anchor` and image in the docs a reader opens resolves,
 * so a broken one fails `pnpm check` instead of waiting for a reviewer. External links are
 * never fetched.
 */
const ROOT = join(import.meta.dirname, "..");

/** The pages checked: the README, the user guide and the top-level docs. */
const isDocsPage = (path: string) =>
  path === "README.md" ||
  /^docs\/guide\/.+\.md$/.test(path) ||
  /^docs\/[^/]+\.md$/.test(path);

/** A throwaway repo of `files` (path to text), all tracked; returns its root. */
function plant(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "docs-links-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** The problems `brokenDocLinks` finds when every planted file is tracked and a page. */
function check(files: Record<string, string>, pages = ["README.md"]): string[] {
  return brokenDocLinks(plant(files), Object.keys(files), pages);
}

const SETUP = "# Setup\n\n## Install on the Mac\n\nSteps.\n";

describe("docs links, anchors and images resolve", () => {
  it("passes on the repo as it is", () => {
    const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, env: gitEnv() })
      .toString()
      .split("\0")
      .filter(Boolean);
    expect(brokenDocLinks(ROOT, tracked, tracked.filter(isDocsPage))).toEqual([]);
  });

  it("passes a page whose links, anchors and images all resolve", () => {
    const readme = [
      "# k-factory",
      "",
      "See [setup](docs/setup.md), [its install step](docs/setup.md#install-on-the-mac),",
      "[the ADRs](docs/adr/) and [below](#how-it-works).",
      "![The board](docs/board.png)",
      '<picture><source srcset="docs/board-dark.png" media="(prefers-color-scheme: dark)">',
      '<img src="docs/board.png" alt="The board"></picture>',
      "[CI](https://github.com/example/repo/actions) and [mail](mailto:owner@example.com).",
      "",
      "## How it works",
      "",
      "```sh",
      "[not a link](nowhere.md)",
      "```",
      "",
      "Inline `[not a link](nowhere.md)` either.",
    ].join("\n");
    expect(
      check({
        "README.md": readme,
        "docs/setup.md": SETUP,
        "docs/adr/0001-x.md": "# One\n",
        "docs/board.png": "png",
        "docs/board-dark.png": "png",
      }),
    ).toEqual([]);
  });

  it("fails a link to a file that isn't tracked, with its file and line", () => {
    const problems = check({ "README.md": "# Title\n\nRead [setup](docs/set-up.md).\n" });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^README\.md:3 broken link: docs\/set-up\.md/);
  });

  it("resolves a link from the page's own folder", () => {
    const pages = ["docs/guide/check.md"];
    const files = {
      "docs/guide/check.md": "# Check\n\n[Setup](../setup.md) and [steer](steer.md).\n",
      "docs/setup.md": SETUP,
    };
    const problems = check(files, pages);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^docs\/guide\/check\.md:3 broken link: steer\.md/);
  });

  it("fails an anchor no heading slugs to, in the page or in another", () => {
    const readme = [
      "# k-factory",
      "",
      "## How it works: the Host",
      "",
      "[Here](#how-it-works-the-host) is fine, [there](#how-it-work) isn't.",
      "[Install](docs/setup.md#install-on-a-mac).",
    ].join("\n");
    const problems = check({ "README.md": readme, "docs/setup.md": SETUP });
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^README\.md:5 missing anchor: #how-it-work\b/);
    expect(problems[1]).toMatch(
      /^README\.md:6 missing anchor: docs\/setup\.md#install-on-a-mac/,
    );
  });

  it("slugs a heading as GitHub does: code kept, a word's underscores kept, emphasis dropped", () => {
    const readme = [
      "# k-factory",
      "",
      "## Run `pnpm docs:screenshots` for the snake_case_name **field**",
      "## Setup",
      "## Setup",
      "",
      "[Run](#run-pnpm-docsscreenshots-for-the-snake_case_name-field),",
      "[the first](#setup) and [the second](#setup-1).",
    ].join("\n");
    expect(check({ "README.md": readme })).toEqual([]);
  });

  it("fails an image a page shows that doesn't exist, in Markdown or HTML", () => {
    const readme = [
      "# k-factory",
      "![The board](docs/board.png)",
      '<picture><source srcset="docs/board-dark.png 1x" media="(prefers-color-scheme: dark)">',
      '<img src="docs/board-light.png" alt="The board"></picture>',
    ].join("\n");
    const problems = check({ "README.md": readme, "docs/board-light.png": "png" });
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^README\.md:2 missing image: docs\/board\.png/);
    expect(problems[1]).toMatch(/^README\.md:3 missing image: docs\/board-dark\.png/);
  });

  it("says how to fix each problem", () => {
    const readme = "# T\n\n[a](gone.md) [b](#gone) ![c](gone.png)\n";
    const problems = check({ "README.md": readme });
    expect(problems).toHaveLength(3);
    for (const problem of problems) {
      expect(problem).toMatch(/: .+ — .+/);
    }
  });
});
