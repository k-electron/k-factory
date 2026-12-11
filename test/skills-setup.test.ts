/**
 * Skills setup (ticket 198): each Workspace in the app state says whether its folder has been
 * set up for Matt Pocock's skills, and remembers the Owner's Not now.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Workspace } from "../src/shared/api.ts";
import { type Harness, startHarness } from "./harness.ts";

let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

function write(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

/** The heading `/setup-matt-pocock-skills` leaves in `file` at the folder's root. */
function markHeading(folder: string, file = "CLAUDE.md") {
  write(
    join(folder, file),
    "# alpha\n\nSome notes.\n\n## Agent skills\n\n### Issue tracker\n\nGitHub.\n",
  );
}

/** The issue tracker doc `/setup-matt-pocock-skills` leaves. */
function markTracker(folder: string) {
  write(join(folder, "docs", "agents", "issue-tracker.md"), "# Issue tracker\n");
}

/** Puts the setup skill on the Host, as the Owner's own skill or inside a plugin. */
function installSkill(where: "skills" | "plugins" = "skills") {
  const skill =
    where === "skills"
      ? join(h.claudeConfigDir, "skills", "setup-matt-pocock-skills")
      : join(
          h.claudeConfigDir,
          "plugins",
          "marketplaces",
          "a-marketplace",
          "plugins",
          "a-plugin",
          "skills",
          "setup-matt-pocock-skills",
        );
  write(join(skill, "SKILL.md"), "---\nname: setup-matt-pocock-skills\n---\n");
}

async function workspace(folder = h.project): Promise<Workspace> {
  const { status, body } = await h.api<Workspace>("POST", "/api/workspaces", { folder });
  expect(status).toBe(201);
  return body;
}

async function skillsSetup(id: string) {
  const found = (await h.state()).workspaces.find((ws) => ws.id === id);
  if (!found) throw new Error("No such Workspace in the state");
  return found.skillsSetup;
}

const notNow = (id: string) =>
  h.api("POST", `/api/workspaces/${id}/skills-setup/not-now`);

describe("the four states", () => {
  test("a folder with both marks is done", async () => {
    installSkill();
    markHeading(h.project);
    markTracker(h.project);
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("done");
  });

  test("a folder with neither mark is offered while the skill is installed", async () => {
    installSkill();
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("offered");
  });

  test("Not now declines the offer", async () => {
    installSkill();
    const ws = await workspace();
    expect((await notNow(ws.id)).status).toBe(204);
    expect(await skillsSetup(ws.id)).toBe("declined");
  });

  test("a folder that is missing is unavailable, even after Not now", async () => {
    installSkill();
    const other = join(h.root, "projects", "beta");
    mkdirSync(other);
    const ws = await workspace(other);
    await notNow(ws.id);
    rmSync(other, { recursive: true });
    expect(await skillsSetup(ws.id)).toBe("unavailable");
  });

  test("Not now on a Workspace that doesn't exist is refused", async () => {
    expect((await notNow("nope")).status).toBe(404);
  });
});

describe("the marks", () => {
  test("the heading counts in AGENTS.md as well as CLAUDE.md", async () => {
    installSkill();
    markHeading(h.project, "AGENTS.md");
    markTracker(h.project);
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("done");
  });

  test("the heading alone still offers", async () => {
    installSkill();
    markHeading(h.project);
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("offered");
  });

  test("the issue tracker doc alone still offers", async () => {
    installSkill();
    markTracker(h.project);
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("offered");
  });

  test("a deeper heading of the same name isn't the mark", async () => {
    installSkill();
    write(join(h.project, "CLAUDE.md"), "# alpha\n\n### Agent skills\n");
    markTracker(h.project);
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("offered");
  });

  test("once setup writes its marks, the next state says done", async () => {
    installSkill();
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("offered");
    markHeading(h.project);
    markTracker(h.project);
    expect(await skillsSetup(ws.id)).toBe("done");
  });

  test("a set-up folder stays done after Not now", async () => {
    installSkill();
    markHeading(h.project);
    markTracker(h.project);
    const ws = await workspace();
    await notNow(ws.id);
    expect(await skillsSetup(ws.id)).toBe("done");
  });
});

describe("the skill on the Host", () => {
  test("found under a plugin's skills folder, it offers", async () => {
    installSkill("plugins");
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("offered");
  });

  test("found in neither place, the Workspace is unavailable", async () => {
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("unavailable");
  });

  test("another skill of the same plugin doesn't count", async () => {
    write(
      join(
        h.claudeConfigDir,
        "plugins",
        "cache",
        "m",
        "p",
        "1.0.0",
        "skills",
        "tdd",
        "SKILL.md",
      ),
      "---\nname: tdd\n---\n",
    );
    const ws = await workspace();
    expect(await skillsSetup(ws.id)).toBe("unavailable");
  });

  test("with the skill gone, a declined Workspace is unavailable", async () => {
    installSkill();
    const ws = await workspace();
    await notNow(ws.id);
    rmSync(join(h.claudeConfigDir, "skills"), { recursive: true });
    expect(await skillsSetup(ws.id)).toBe("unavailable");
  });
});

test("Not now survives a restart and is on every Device's state", async () => {
  installSkill();
  const ws = await workspace();
  const other = join(h.root, "projects", "beta");
  mkdirSync(other);
  const untouched = await workspace(other);
  await notNow(ws.id);
  await h.restart();
  // Every Device reads the one state the Host builds.
  expect(await skillsSetup(ws.id)).toBe("declined");
  expect(await skillsSetup(untouched.id)).toBe("offered");
});

test("the check reads only files, so a folder whose git is broken still works", async () => {
  installSkill();
  markHeading(h.project);
  markTracker(h.project);
  // A `.git` file pointing nowhere makes every git command in the folder fail.
  writeFileSync(join(h.project, ".git"), "gitdir: /nowhere/at/all\n");
  const ws = await workspace();
  expect(await skillsSetup(ws.id)).toBe("done");
});
