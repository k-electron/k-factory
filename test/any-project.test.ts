/**
 * Ticket 531 (ADR 0057): any other project becomes a Workspace with the same flow. Taking the
 * offer of Skills setup first writes into the repo what needs no question, and only what is
 * missing: an AGENTS.md when it has neither AGENTS.md nor CLAUDE.md, and the five triage labels
 * it lacks on GitHub. Then a fresh empty repo and an existing repo each go from Skills setup to
 * a merged PR through the default Pipeline, on the real server with the stand-in Claude Code and
 * the stand-in GitHub.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { gitEnv } from "../src/server/git-env.ts";
import type { Idea, Stage, Workspace } from "../src/shared/api.ts";
import { addPull, editRepo, readRepo } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

const SETUP = "/setup-matt-pocock-skills";
const TRIAGE = [
  "needs-triage",
  "needs-info",
  "ready-for-agent",
  "ready-for-human",
  "wontfix",
];

function write(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

function git(folder: string, ...args: string[]) {
  execFileSync("git", args, {
    cwd: folder,
    env: gitEnv({
      GIT_AUTHOR_NAME: "Owner",
      GIT_AUTHOR_EMAIL: "owner@example.com",
      GIT_COMMITTER_NAME: "Owner",
      GIT_COMMITTER_EMAIL: "owner@example.com",
    }),
    stdio: "ignore",
  });
}

/** A project folder beside the harness's own, under the folder picker's root. */
function folderNamed(name: string): string {
  const folder = join(dirname(h.project), name);
  mkdirSync(folder, { recursive: true });
  return folder;
}

/** A repo just made with `git init`: no files, no commits. */
function freshRepo(): string {
  const folder = folderNamed("fresh");
  git(folder, "init", "-q");
  return folder;
}

/** A repo with history: a README, its own CLAUDE.md and code, and a `bug` label on GitHub. */
function existingRepo(): string {
  const folder = folderNamed("shop");
  git(folder, "init", "-q");
  write(join(folder, "README.md"), "# Shop\n\nA small shop.\n");
  write(join(folder, "CLAUDE.md"), "# Shop\n\nRun the tests with make test.\n");
  write(join(folder, "src", "cart.js"), "export const cart = [];\n");
  git(folder, "add", "-A");
  git(folder, "commit", "-q", "-m", "First commit");
  editRepo(folder, (repo) => {
    repo.labels.push({
      name: "bug",
      color: "d73a4a",
      description: "Something isn't working",
    });
  });
  return folder;
}

/** Puts `/setup-matt-pocock-skills` on the Host, among the Owner's own skills. */
function installSkill() {
  write(
    join(h.claudeConfigDir, "skills", "setup-matt-pocock-skills", "SKILL.md"),
    "---\n---\n",
  );
}

async function workspaceAt(folder: string): Promise<Workspace> {
  const { status, body } = await h.api<Workspace>("POST", "/api/workspaces", { folder });
  expect(status).toBe(201);
  return body;
}

/** Taps Set up: Skills setup's Session, once its command is typed in. */
async function setUp(ws: Workspace): Promise<string> {
  const opened = await h.api<{ sessionId: string }>(
    "POST",
    `/api/workspaces/${ws.id}/skills-setup`,
  );
  expect(opened.status).toBe(201);
  const { sessionId } = opened.body;
  await eventually(async () => expect(await h.screen(sessionId)).toContain(SETUP));
  return sessionId;
}

const labelsOf = (folder: string) => readRepo(folder).labels;
const read = (path: string) => readFileSync(path, "utf8");

describe("what Set up writes into the repo first", () => {
  test("a repo with neither AGENTS.md nor CLAUDE.md gets an AGENTS.md named for it", async () => {
    const folder = freshRepo();
    await setUp(await workspaceAt(folder));
    const agents = read(join(folder, "AGENTS.md"));
    expect(agents.startsWith("# fresh\n")).toBe(true);
    expect(agents).not.toMatch(/^## Agent skills/m); // the skill writes that, once asked
    expect(existsSync(join(folder, "CLAUDE.md"))).toBe(false);
  });

  test("a repo's own CLAUDE.md is left as it is, with no AGENTS.md beside it", async () => {
    const folder = existingRepo();
    await setUp(await workspaceAt(folder));
    expect(read(join(folder, "CLAUDE.md"))).toBe(
      "# Shop\n\nRun the tests with make test.\n",
    );
    expect(existsSync(join(folder, "AGENTS.md"))).toBe(false);
  });

  test("a repo's own AGENTS.md is left as it is", async () => {
    const folder = folderNamed("notes");
    write(join(folder, "AGENTS.md"), "# Notes\n\nKeep it short.\n");
    await setUp(await workspaceAt(folder));
    expect(read(join(folder, "AGENTS.md"))).toBe("# Notes\n\nKeep it short.\n");
  });

  test("the five triage labels the repo lacks are made, and one it has keeps its colour", async () => {
    const folder = existingRepo();
    editRepo(folder, (repo) => {
      repo.labels.push({ name: "needs-info", color: "000000", description: "Ours" });
    });
    await setUp(await workspaceAt(folder));
    await eventually(() =>
      expect(labelsOf(folder).map((label) => label.name)).toEqual(
        expect.arrayContaining(TRIAGE),
      ),
    );
    const labels = labelsOf(folder);
    expect(labels.find((label) => label.name === "needs-info")).toEqual({
      name: "needs-info",
      color: "000000",
      description: "Ours",
    });
    expect(labels.find((label) => label.name === "bug")?.color).toBe("d73a4a");
    expect(labels.filter((label) => label.name === "needs-info")).toHaveLength(1);
  });

  test("a repo whose triage labels doc names its own labels gets none from Set up", async () => {
    const folder = existingRepo();
    write(
      join(folder, "docs", "agents", "triage-labels.md"),
      "# Triage Labels\n\n| `needs-triage` | `bug:triage` |\n",
    );
    const sessionId = await setUp(await workspaceAt(folder));
    expect(sessionId).toBeTruthy();
    expect(labelsOf(folder).map((label) => label.name)).toEqual(["bug"]);
    expect(h.ghCalls().filter((call) => call.args.includes("POST"))).toEqual([]);
  });

  test("a folder with no GitHub repo yet still opens Skills setup, with its AGENTS.md", async () => {
    const folder = freshRepo();
    write(join(folder, "no-github"), "");
    const sessionId = await setUp(await workspaceAt(folder));
    expect(sessionId).toBeTruthy();
    expect(existsSync(join(folder, "AGENTS.md"))).toBe(true);
    expect(labelsOf(folder)).toEqual([]);
  });
});

describe.each([
  ["a fresh empty repo", freshRepo, "AGENTS.md", false],
  ["an existing repo", existingRepo, "CLAUDE.md", true],
])(
  "%s reaches a merged PR through the default Pipeline",
  (_, makeRepo, agentsFile, hasCommit) => {
    test("Skills setup, an Idea, every Stage of the Grill Flow, and Done with its merged PR", async () => {
      installSkill();
      const folder = makeRepo();
      const ws = await workspaceAt(folder);
      const workspace = async () =>
        (await h.state()).workspaces.find((each) => each.id === ws.id);
      expect((await workspace())?.skillsSetup).toBe("offered");

      // Skills setup: k-factory's part, then the skill's, as it writes once the Owner confirms.
      await setUp(ws);
      await eventually(() =>
        expect(labelsOf(folder).map((label) => label.name)).toEqual(
          expect.arrayContaining(TRIAGE),
        ),
      );
      const agents = join(folder, agentsFile);
      writeFileSync(
        agents,
        `${read(agents)}\n## Agent skills\n\n### Issue tracker\n\nGitHub.\n`,
      );
      write(join(folder, "docs", "agents", "issue-tracker.md"), "# Issue tracker\n");
      expect((await workspace())?.skillsSetup).toBe("done");

      // An Idea opens its Issue in the repo.
      const added = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
        title: "Export the cart to CSV",
      });
      const idea = async () =>
        (await h.state()).ideas.find((each) => each.id === added.body.id);
      await eventually(async () => expect((await idea())?.issue).toBe("#41"));

      // Started on the Grill Flow, then on along each Stage's first Route.
      const { flows, stages } = await h.state();
      const grill = flows.find((flow) => flow.name === "Grill");
      if (!grill) throw new Error("No Grill Flow");
      const named = (id: string | null) => stages.find((stage) => stage.id === id)?.name;
      expect(grill.stageIds.map(named)).toEqual([
        "Grill",
        "Spec",
        "Tickets",
        "Build",
        "Review",
        "Retro",
      ]);
      const started = await h.api("POST", `/api/ideas/${added.body.id}/moves`, {
        flowId: grill.id,
      });
      expect(started.status).toBe(200);

      const take = async (from: Stage, to: string | null) => {
        const route = from.routes.find((each) => each.toStageId === to);
        if (!route) throw new Error(`No Route from ${from.name}`);
        const taken = await h.api("POST", `/api/ideas/${added.body.id}/moves`, {
          route: route.id,
        });
        expect(taken.status).toBe(200);
      };
      const stageOf = (id: string) => stages.find((stage) => stage.id === id) as Stage;
      for (const [index, id] of grill.stageIds.entries()) {
        expect((await idea())?.stageId).toBe(id);
        const next = grill.stageIds[index + 1] ?? null;
        if (named(id) === "Review") {
          // The Build Stage's PR merges, closing the Idea's Issue, and the next sync reads it.
          const pr = addPull(folder, {
            title: "Export the cart to CSV",
            branch: "export-csv",
            body: "Adds the export.\n\nCloses #41",
            state: "closed",
            merged: true,
          });
          await h.api("POST", `/api/workspaces/${ws.id}/sync`);
          expect((await idea())?.pullRequest).toMatchObject({
            number: pr,
            state: "merged",
          });
        }
        await take(stageOf(id), next);
      }

      // Done: the Issue closed as completed, and the Idea keeps its merged PR.
      const done = await idea();
      expect(done?.doneAt).toEqual(expect.any(Number));
      expect(done?.pullRequest?.state).toBe("merged");
      await eventually(() =>
        expect(
          readRepo(folder).issues.find((issue) => issue.number === 41),
        ).toMatchObject({
          state: "closed",
          stateReason: "completed",
        }),
      );
      // Skills setup ran in the repo's own folder, and every Stage's Session in the Idea's own
      // worktree once the repo has a commit to make one from (ticket 655), else in the folder;
      // the Grill's with its skill typed.
      const ideaFolder = done?.worktree
        ? join(folder, ".claude", "worktrees", done.worktree)
        : folder;
      expect(Boolean(done?.worktree)).toBe(hasCommit);
      const launches = h.launches();
      expect(launches[0]?.cwd).toBe(folder);
      expect(launches.slice(1).every((launch) => launch.cwd === ideaFolder)).toBe(true);
      expect(
        launches.some(
          (launch) =>
            launch.cwd === ideaFolder && launch.pastes[0]?.startsWith("/grill-with-docs"),
        ),
      ).toBe(true);
    });
  },
);
