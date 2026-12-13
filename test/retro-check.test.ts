import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { closedTickets, retroProblem } from "../scripts/retro-check-lib.ts";

/**
 * Ticket 387: the Owner asked for a retro after each merge. A pull request that closes a ticket
 * must add, or already have, `docs/retros/<n>-*.md` for one of the tickets it closes, so a merge
 * without its retro is caught on the PR instead of found later.
 */
describe("the tickets a pull request closes", () => {
  test("are read from GitHub's closing words, in any case, once each", () => {
    expect(
      closedTickets(
        "Closes #42\n\nFixes #7, and resolves #42. resolved #9 fixed #10 close #11",
      ),
    ).toEqual([7, 9, 10, 11, 42]);
  });

  test("are read when GitHub's optional colon follows the closing word", () => {
    expect(closedTickets("Fixes: #12\nCloses:#13")).toEqual([12, 13]);
  });

  test("are none when the body only mentions issues", () => {
    expect(closedTickets("Part of #5. Spec: #280. See #12.")).toEqual([]);
    expect(closedTickets("")).toEqual([]);
  });
});

describe("a pull request's retro", () => {
  test("missing for the ticket it closes fails, naming the file to add", () => {
    expect(retroProblem("Closes #387", ["385-dialogs-in-terminal.md"])).toBe(
      "this PR closes #387 but adds no retro: add docs/retros/387-<slug>.md (docs/retros/README.md)",
    );
  });

  test("present for the ticket it closes passes, numbers padded to three digits", () => {
    expect(retroProblem("Closes #387", ["387-retro-check.md"])).toBeNull();
    expect(retroProblem("Fixes #7", ["007-folder-picker.md"])).toBeNull();
  });

  test("for any one of several closed tickets passes, one retro per merge", () => {
    expect(retroProblem("Closes #142\nCloses #143", ["143-compose.md"])).toBeNull();
    expect(retroProblem("Closes #142\nCloses #143", ["140-dual-mode.md"])).toBe(
      "this PR closes #142, #143 but adds no retro: add docs/retros/142-<slug>.md or docs/retros/143-<slug>.md (docs/retros/README.md)",
    );
  });

  test("isn't asked of a pull request that closes nothing", () => {
    expect(retroProblem("A config change, no ticket.", [])).toBeNull();
  });

  test("doesn't match a longer number or the README", () => {
    expect(
      retroProblem("Closes #38", ["387-retro-check.md", "README.md"]),
    ).not.toBeNull();
  });
});

describe("node scripts/retro-check.ts", () => {
  const script = resolve(import.meta.dirname, "../scripts/retro-check.ts");
  const run = (body: string, files: string[]) => {
    const dir = mkdtempSync(join(tmpdir(), "retros-"));
    mkdirSync(dir, { recursive: true });
    for (const file of files) writeFileSync(join(dir, file), "# Retro\n");
    return spawnSync(process.execPath, [script, dir], {
      env: { ...process.env, PR_BODY: body },
      encoding: "utf8",
    });
  };

  test("exits 1 and says which retro to add when it is missing", () => {
    const result = run("Closes #387", []);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("retro-check: this PR closes #387 but adds no retro");
  });

  test("exits 0 when the retro is there", () => {
    expect(run("Closes #387", ["387-retro-check.md"]).status).toBe(0);
  });
});

describe("CI", () => {
  test("runs the retro check on each pull request, and the gate's check job needs it", () => {
    const workflow = readFileSync(
      resolve(import.meta.dirname, "../.github/workflows/ci.yml"),
      "utf8",
    );
    const job = workflow
      .split(/\n(?= {2}\w)/)
      .find((part) => part.startsWith("  retros:"));
    expect(job).toContain("if: github.event_name == 'pull_request'");
    expect(job).toMatch(/PR_BODY: \$\{\{ github\.event\.pull_request\.body \}\}/);
    expect(job).toContain("scripts/retro-check.ts");
    expect(workflow).toMatch(/needs: \[[^\]]*\bretros\b[^\]]*\]/);
  });
});
