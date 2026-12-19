/**
 * A database at the oldest schema this version upgrades, with data like the Owner's, upgraded to
 * today's schema by the Store (ticket 333, spec #328; ticket 744): an Update runs this whole path
 * for an install that old.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, test } from "vitest";
import { Store } from "../src/server/store.ts";

let dir: string;
let fresh: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kf-upgrade-"));
  fresh = mkdtempSync(join(tmpdir(), "kf-fresh-"));
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.exec(
    readFileSync(join(import.meta.dirname, "fixtures", "install-schema-15.sql"), "utf8"),
  );
  db.close();
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  rmSync(fresh, { recursive: true, force: true });
});

/** Reads one PRAGMA of a closed database. */
function pragma(folder: string, name: string): unknown[] {
  const db = new DatabaseSync(join(folder, "k-factory.db"));
  const rows = db.prepare(`PRAGMA ${name}`).all();
  db.close();
  return rows;
}

const OPUS = { model: "opus", effort: "high", advisor: "off" };
const BUILDER = { model: "sonnet", effort: "high", advisor: "opus" };

test("an install's Workspaces, Ideas, Sessions and Overrides come through every migration since the oldest it upgrades (ticket 333)", () => {
  const store = new Store(dir);
  const stageName = (id: string | null) =>
    id === null ? null : (store.stages().find((s) => s.id === id)?.name ?? "removed");
  const flowName = (id: string | null) =>
    id === null ? null : (store.flows().find((f) => f.id === id)?.name ?? "removed");

  expect(
    store.workspaces().map(({ id, name, folder }) => ({ id, name, folder })),
  ).toEqual([
    { id: "ws-factory", name: "k-factory", folder: "/projects/k-factory" },
    { id: "ws-bench", name: "k-bench", folder: "/projects/k-bench" },
  ]);
  const ideas = store.ideas().map((idea) => ({
    title: idea.title,
    notes: idea.notes,
    issue: idea.issue,
    workspace: idea.workspaceId,
    stage: stageName(idea.stageId),
    flow: flowName(idea.flowId),
    done: idea.doneAt,
  }));
  expect(ideas).toHaveLength(4);
  expect(ideas).toEqual(
    expect.arrayContaining([
      {
        title: "Dark mode",
        notes: "Follow the system's appearance.\nTwo lines of notes.",
        issue: "#12",
        workspace: "ws-factory",
        stage: "Grill",
        flow: "Grill",
        done: null,
      },
      {
        title: "Offline mode",
        notes: "",
        issue: "#14",
        workspace: "ws-factory",
        stage: "Build",
        flow: "Grill",
        done: null,
      },
      {
        title: "Search across Workspaces",
        notes: "Later.",
        issue: "",
        workspace: "ws-factory",
        stage: null,
        flow: null,
        done: null,
      },
      {
        title: "Titles keep accents and emoji: café 🚀",
        notes: "",
        issue: "#3",
        workspace: "ws-bench",
        stage: "Review",
        flow: "Grill",
        done: null,
      },
    ]),
  );

  expect(store.sessions().map((s) => ({ ...s, stage: stageName(s.stageId) }))).toEqual([
    {
      id: "session-dark",
      ideaId: "idea-dark",
      stageId: "stage-grill",
      workspaceId: null,
      conversationId: "conversation-dark",
      launch: OPUS,
      createdAt: 1765249200000,
      ticket: null,
      stage: "Grill",
    },
    {
      id: "session-offline-spec",
      ideaId: "idea-offline",
      stageId: "stage-spec",
      workspaceId: null,
      conversationId: "conversation-offline-1",
      launch: OPUS,
      createdAt: 1765253000000,
      ticket: null,
      stage: "Spec",
    },
    {
      id: "session-offline",
      ideaId: "idea-offline",
      stageId: "stage-build",
      workspaceId: null,
      conversationId: "conversation-offline-2",
      launch: BUILDER,
      createdAt: 1765256400000,
      ticket: null,
      stage: "Build",
    },
    {
      id: "session-unicode",
      ideaId: "idea-unicode",
      stageId: "stage-review",
      workspaceId: null,
      conversationId: "conversation-unicode",
      launch: OPUS,
      createdAt: 1765267200000,
      ticket: null,
      stage: "Review",
    },
  ]);
  // Each Session from before Session opens were recorded counts as one open of its own.
  expect(store.sessionOpens().map((o) => [o.sessionId, o.carriedOn])).toEqual([
    ["session-dark", false],
    ["session-offline-spec", false],
    ["session-offline", false],
    ["session-unicode", false],
  ]);
  expect(store.overrides("ws-bench")).toEqual({ "stage-build": { model: "opus" } });
  expect(store.overrides("ws-factory")).toEqual({});
  store.close();
});

test("the Owner's edited Prompt and the Prompts left as shipped come through as they were (ticket 333)", () => {
  const store = new Store(dir);
  const prompt = (name: string) => store.stages().find((s) => s.name === name)?.prompt;
  expect(prompt("Grill")).toBe(
    "/grill-with-docs\n\nGrill me on this idea until we share a clear picture of it.\n\nIdea: {{title}}\n\n{{notes}}\n\nKeep each question to one line.",
  );
  expect(prompt("Spec")).toBe(
    "/to-spec\n\nWrite the spec into {{issue}}: edit that Issue rather than opening a new one.",
  );
  expect(prompt("Tickets")).toBe(
    "/to-tickets {{issue}}\n\nOpen the tickets as sub-issues of {{issue}}.",
  );
  expect(prompt("Review")).toBe(
    "Walk me through the pull request for {{title}} {{issue}} and what the code review found. Fix what I ask for, then write the PR body with /pr.",
  );
  expect(store.stages().find((s) => s.name === "Build")?.launch).toEqual(BUILDER);
  store.close();
});

test("an install's Triage Prompt left as shipped no longer types the Issue's body; one the Owner edited stays (#881)", () => {
  const db = new DatabaseSync(join(fresh, "k-factory.db"));
  db.exec(
    readFileSync(join(import.meta.dirname, "fixtures", "install-schema-15.sql"), "utf8"),
  );
  db.exec(
    "UPDATE stages SET prompt = '/triage {{issue}}\n\n{{notes}}\n\nBe brief.' WHERE name = 'Triage'",
  );
  db.close();
  const prompt = (folder: string) => {
    const store = new Store(folder);
    const found = store.stages().find((s) => s.name === "Triage")?.prompt;
    store.close();
    return found;
  };
  expect(prompt(dir)).toBe("/triage {{issue}}\n\nIdea: {{title}}");
  expect(prompt(fresh)).toBe("/triage {{issue}}\n\n{{notes}}\n\nBe brief.");
});

test("the upgraded database is whole, at today's schema, with a Snapshot of the one before (ticket 333)", () => {
  new Store(dir).close();
  new Store(fresh).close();

  expect(pragma(dir, "integrity_check")).toEqual([{ integrity_check: "ok" }]);
  expect(pragma(dir, "foreign_key_check")).toEqual([]);
  expect(pragma(dir, "user_version")).toEqual(pragma(fresh, "user_version"));
  expect(readdirSync(join(dir, "backups"))).toEqual([
    expect.stringMatching(/^before-schema-15-.+\.db$/),
  ]);
});
