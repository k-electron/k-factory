/** The Store's migrations and the API's change announcements, without tmux or a server. */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createApp } from "../src/server/app.ts";
import { Changes } from "../src/server/changes.ts";
import type { FolderBrowser } from "../src/server/folders.ts";
import type { IssueSync } from "../src/server/issue-sync.ts";
import type { Moves } from "../src/server/moves.ts";
import type { Sessions } from "../src/server/sessions.ts";
import { Store } from "../src/server/store.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kf-store-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** What undoes each migration's schema, by its index, to stand in for an older install. */
const UNDO_MIGRATION: Record<number, string> = {
  15: `DROP TABLE session_conversations;
      ALTER TABLE session_opens DROP COLUMN conversation_id;`,
  16: "ALTER TABLE sessions DROP COLUMN closed_at;",
  17: "ALTER TABLE sessions DROP COLUMN conversation_not_found_at;",
  18: "DROP TABLE owed_prompts;",
  19: "ALTER TABLE session_conversations DROP COLUMN transcript;",
  20: "DROP TABLE plan_usage;",
  21: "ALTER TABLE workspaces DROP COLUMN skills_declined_at;",
  // Every Session belonged to an Idea at a Stage. Foreign keys are off, so dropping the table
  // doesn't take the rows that point at it.
  22: `PRAGMA foreign_keys = OFF;
      CREATE TABLE sessions_old (
        id              TEXT PRIMARY KEY,
        idea_id         TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
        stage_id        TEXT NOT NULL,
        conversation_id TEXT NOT NULL,
        model           TEXT NOT NULL,
        effort          TEXT NOT NULL,
        advisor         TEXT NOT NULL,
        created_at      INTEGER NOT NULL,
        closed_at       INTEGER,
        conversation_not_found_at INTEGER
      );
      INSERT INTO sessions_old SELECT id, idea_id, stage_id, conversation_id, model, effort,
        advisor, created_at, closed_at, conversation_not_found_at FROM sessions
        WHERE idea_id IS NOT NULL;
      DROP TABLE sessions;
      ALTER TABLE sessions_old RENAME TO sessions;
      PRAGMA foreign_keys = ON;`,
  23: "ALTER TABLE flows DROP COLUMN description;",
  24: "DROP TABLE retired_issues;",
  25: "ALTER TABLE ideas DROP COLUMN pull_request;",
  26: "ALTER TABLE workspaces DROP COLUMN issues_url;",
  27: "ALTER TABLE ideas DROP COLUMN worktree;",
  28: `DROP TABLE host_settings;
      ALTER TABLE sessions DROP COLUMN limit_carried_on_at;
      ALTER TABLE sessions DROP COLUMN limit_answered;`,
  29: `ALTER TABLE owed_prompts DROP COLUMN sent_at_compactions;
      ALTER TABLE owed_prompts DROP COLUMN compact;`,
  30: "ALTER TABLE sessions DROP COLUMN ticket;",
  31: `ALTER TABLE host_settings DROP COLUMN carry_on_after_stop;
      ALTER TABLE sessions DROP COLUMN gave_up_carrying_on_at;
      ALTER TABLE sessions DROP COLUMN carried_on_by_itself_at;
      ALTER TABLE sessions DROP COLUMN carry_on_try;
      ALTER TABLE sessions DROP COLUMN carried_on_from;
      ALTER TABLE sessions DROP COLUMN stop_seen_at;
      ALTER TABLE sessions DROP COLUMN seen_turn;
      ALTER TABLE sessions DROP COLUMN seen_running;`,
  32: `UPDATE stages SET prompt = '/triage {{issue}}

Idea: {{title}}

{{notes}}' WHERE name = 'Triage' AND prompt = '/triage {{issue}}

Idea: {{title}}';`,
  // Data only: a rewound database keeps the Pipeline it has, which the migration rewrites only
  // where it is still as shipped before #887.
  33: "",
  // Data only, as 33: a rewound database keeps the Routes it has (#893).
  34: "",
  // A rewound database keeps the Flows' lines it has; the Routes lose their reasons and marks.
  35: `ALTER TABLE routes DROP COLUMN suggested;
      ALTER TABLE routes DROP COLUMN reason;`,
};

/** Takes the closed database back to how it stood after `version` migrations. */
function rewind(version: number) {
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  const { user_version: current } = db.prepare("PRAGMA user_version").get() as {
    user_version: number;
  };
  for (let index = current - 1; index >= version; index--) {
    const undo = UNDO_MIGRATION[index];
    if (undo === undefined) throw new Error(`No undo for migration ${index}`);
    db.exec(undo);
  }
  db.exec(`PRAGMA user_version = ${version};`);
  db.close();
}

/** A Store with a Workspace, an Idea at the first Stage, and a Session for it. */
function seeded() {
  const store = new Store(dir);
  const ws = store.createWorkspace("alpha", dir);
  const idea = store.createIdea(ws.id, "Dark mode", "");
  const stage = store.stages()[0];
  if (!stage) throw new Error("No Stages");
  store.moveIdea(idea.id, stage.id);
  return { store, idea, stage };
}

test("Sessions from before conversations were kept keep their one conversation, and their opens follow it (#148)", () => {
  const { store, idea, stage } = seeded();
  store.addSession({
    id: "old",
    ideaId: idea.id,
    stageId: stage.id,
    conversationId: "c",
    launch: stage.launch,
  });
  store.addSessionOpen(
    { ideaId: idea.id, sessionId: "old", stageId: stage.id, carriedOn: false },
    "c",
  );
  store.close();
  rewind(15); // before every conversation was kept

  const reopened = new Store(dir);
  expect(reopened.conversationsOf("old")).toEqual(["c"]);
  expect(reopened.conversationWasAt("c", stage.id)).toBe(true);
  reopened.close();
});

test("Sessions from before Workspace Sessions keep their Idea, Stage and all kept with them (ticket 199)", () => {
  const { store, idea, stage } = seeded();
  const launch = { model: "sonnet", effort: "high", advisor: "off" } as const;
  const at = { ideaId: idea.id, stageId: stage.id, launch };
  store.addSession({ id: "old", conversationId: "c", ...at });
  store.addSession({ id: "kept", conversationId: "d", ...at });
  store.followConversation("old", "e");
  store.noteTranscript("old", "e", "/transcripts/e.jsonl");
  store.closeSession("old");
  store.markConversationNotFound("old");
  store.owePrompt("kept", "/grill-with-docs");
  const before = store.sessions();
  store.close();
  rewind(22); // before a Session could belong to a Workspace

  const reopened = new Store(dir);
  expect(reopened.sessions()).toEqual(before);
  expect(reopened.sessions()[0]).toMatchObject({
    ideaId: idea.id,
    stageId: stage.id,
    workspaceId: null,
  });
  expect(reopened.conversationsOf("old")).toEqual(["c", "e"]);
  expect(reopened.conversationsOfIdea(idea.id).map((c) => c.transcript)).toContain(
    "/transcripts/e.jsonl",
  );
  expect(reopened.closedSessions()).toEqual(new Set(["old"]));
  expect(reopened.conversationsNotFound()).toEqual(new Set(["old"]));
  expect(reopened.owedPrompts()).toMatchObject([
    { sessionId: "kept", text: "/grill-with-docs" },
  ]);
  // Deleting the Idea still takes its Sessions, and what they kept, with them.
  reopened.deleteIdea(idea.id);
  expect(reopened.sessions()).toEqual([]);
  expect(reopened.owedPrompts()).toEqual([]);
  reopened.close();
});

test("a Session belongs to an Idea or to a Workspace, and a Workspace's goes with it (ticket 199)", () => {
  const { store, idea, stage } = seeded();
  const launch = { model: "opus", effort: "default", advisor: "off" } as const;
  const ws = store.workspaces()[0];
  if (!ws) throw new Error("No Workspace");
  store.addSession({ id: "setup", workspaceId: ws.id, conversationId: "s", launch });
  store.addSession({
    id: "idea",
    ideaId: idea.id,
    stageId: stage.id,
    conversationId: "i",
    launch,
  });
  expect(store.session("setup")).toMatchObject({
    workspaceId: ws.id,
    ideaId: null,
    stageId: null,
  });
  expect(store.session("idea")).toMatchObject({ workspaceId: null, ideaId: idea.id });
  store.deleteWorkspace(ws.id);
  expect(store.sessions()).toEqual([]);
  store.close();
});

test("a Move whose Session fails to open still tells every Device the Idea moved", async () => {
  const { store, idea } = seeded();
  const changes = new Changes();
  let announced = 0;
  changes.subscribe(() => announced++);
  const failing = {
    move: async (ideaId: string, to: string | null) => {
      store.moveIdea(ideaId, to);
      throw new Error("tmux failed");
    },
  } as unknown as Moves;
  const app = createApp({
    store,
    sessions: {} as Sessions,
    moves: failing,
    issues: {} as IssueSync,
    changes,
    version: () => ({
      running: null,
      lastUpdate: null,
      updating: null,
      canUpdate: false,
    }),
    folders: {} as FolderBrowser,
  });
  const second = store.stages()[1];
  const response = await app.request(`/api/ideas/${idea.id}/moves`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ to: second?.id }),
  });
  expect(response.status).toBe(500);
  expect(announced).toBe(1);
  store.close();
});

test("a Pipeline emptied by the Owner stays empty after a restart; only a new install gets the defaults", () => {
  const store = new Store(dir);
  expect(store.stages().length).toBeGreaterThan(0);
  for (const stage of store.stages()) store.deleteStage(stage.id);
  store.close();
  const reopened = new Store(dir);
  expect(reopened.stages()).toEqual([]);
  reopened.close();
});

test("an install from before Flow descriptions gains each default Flow's line, and a Flow of its own gets none (ticket 253)", () => {
  const store = new Store(dir);
  store.close();
  rewind(23); // before Flow descriptions
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.exec(
    "INSERT INTO flows (id, name, color, position) VALUES ('mine', 'Spike', 'sky', 99)",
  );
  db.close();

  const reopened = new Store(dir);
  expect(
    Object.fromEntries(reopened.flows().map((f) => [f.name, f.description])),
  ).toMatchObject({
    // Migration 23 wrote the lines of then, which #887's and #895's migrations bring up to
    // today's.
    Grill: "Most Ideas start here: grill it into shape",
    Small: "Fits one context window: grill, then build",
    Decide: "One decision of a map, grilled on its own",
    Spike: "",
  });
  reopened.close();
});

test("a Flow's line still as shipped becomes its driver, and one the Owner wrote stays (#895)", () => {
  new Store(dir).close();
  rewind(35); // before reasons and drivers
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.exec(`UPDATE flows SET description = 'Most Ideas: grill, spec, tickets, build' WHERE name = 'Grill';
    UPDATE flows SET description = 'Quick work, no tickets' WHERE name = 'Small';
    UPDATE flows SET description = 'A bug: find the cause and fix it' WHERE name = 'Diagnose';`);
  db.close();

  const reopened = new Store(dir);
  expect(
    Object.fromEntries(reopened.flows().map((f) => [f.name, f.description])),
  ).toMatchObject({
    Grill: "Most Ideas start here: grill it into shape",
    Small: "Quick work, no tickets",
    Diagnose: "Something's broken: find the cause, then fix",
  });
  reopened.close();
});

/** The files in the data folder's `backups/`, sorted; none when it doesn't exist. */
function backups(): string[] {
  const folder = join(dir, "backups");
  return existsSync(folder) ? readdirSync(folder).sort() : [];
}

test("an older database gets a Snapshot, as it was, before it migrates (ticket 329)", () => {
  const { store } = seeded();
  store.close();
  rewind(23); // before Flow descriptions

  new Store(dir).close();
  const taken = backups();
  expect(taken).toHaveLength(1);
  expect(taken[0]).toMatch(/^before-schema-23-\d{4}-\d\d-\d\dT[\d-]+Z\.db$/);
  const snapshot = new DatabaseSync(join(dir, "backups", taken[0] ?? ""));
  expect(snapshot.prepare("PRAGMA user_version").get()).toEqual({ user_version: 23 });
  expect(snapshot.prepare("SELECT title FROM ideas").all()).toEqual([
    { title: "Dark mode" },
  ]);
  const flowColumns = snapshot.prepare("PRAGMA table_info(flows)").all();
  expect(flowColumns.map((c) => c.name)).not.toContain("description");
  snapshot.close();
});

test("a new install and an up-to-date database take no Snapshot (ticket 329)", () => {
  new Store(dir).close();
  new Store(dir).close();
  expect(backups()).toEqual([]);
});

test("only the last three Snapshots stay, and kept-aside copies are left alone (ticket 329)", () => {
  new Store(dir).close();
  rewind(23);
  mkdirSync(join(dir, "backups"));
  const older = [
    "before-schema-20-2026-01-01T00-00-00-000Z.db",
    "before-schema-21-2026-02-01T00-00-00-000Z.db",
    "before-schema-22-2026-03-01T00-00-00-000Z.db",
  ];
  const aside = "failed-2026-01-01T00-00-00-000Z.db";
  for (const name of [...older, aside]) writeFileSync(join(dir, "backups", name), "");

  new Store(dir).close();
  const kept = backups();
  expect(kept).toHaveLength(4);
  expect(kept).toContain(aside);
  expect(kept).not.toContain(older[0]);
  expect(kept).toContain(older[1]);
  expect(kept).toContain(older[2]);
  expect(kept.filter((name) => name.startsWith("before-schema-23-"))).toHaveLength(1);
});

test("when no Snapshot can be written, nothing migrates and the Store says why (ticket 329)", () => {
  new Store(dir).close();
  rewind(23);
  writeFileSync(join(dir, "backups"), "not a folder");

  expect(() => new Store(dir)).toThrow(/Snapshot/);
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  expect(db.prepare("PRAGMA user_version").get()).toEqual({ user_version: 23 });
  db.close();
});

/** Marks the closed database as written by a version `ahead` migrations past this code's. */
function fromNewerVersion(ahead = 1): { newer: number; known: number } {
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  const { user_version: known } = db.prepare("PRAGMA user_version").get() as {
    user_version: number;
  };
  db.exec(`PRAGMA user_version = ${known + ahead}`);
  db.close();
  return { newer: known + ahead, known };
}

test("a database a newer version wrote is refused, untouched, with what to do (ticket 330)", () => {
  new Store(dir).close();
  const { newer, known } = fromNewerVersion(2);

  expect(() => new Store(dir)).toThrow(
    new RegExp(`schema ${newer}.*knows ${known}.*backups.*docs/setup\\.md`, "s"),
  );
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  expect(db.prepare("PRAGMA user_version").get()).toEqual({ user_version: newer });
  db.close();
  expect(backups()).toEqual([]);
});

test("a database from before the oldest schema this version upgrades is refused, untouched, with what to do (ticket 744)", () => {
  new Store(dir).close();
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.exec("PRAGMA user_version = 14");
  db.close();

  expect(() => new Store(dir)).toThrow(
    /schema 14.*from schema 15 on.*Nothing was changed/s,
  );
  const after = new DatabaseSync(join(dir, "k-factory.db"));
  expect(after.prepare("PRAGMA user_version").get()).toEqual({ user_version: 14 });
  after.close();
  expect(backups()).toEqual([]);
});

test("a pull request kept before its checks were read shows with none until the next sync", () => {
  // Ticket 657: a pull request saved by an older version has no checks in its JSON.
  const store = new Store(dir);
  const ws = store.createWorkspace("alpha", dir);
  const idea = store.createIdea(ws.id, "Export to CSV", "");
  store.close();
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.prepare("UPDATE ideas SET pull_request = ? WHERE id = ?").run(
    JSON.stringify({
      number: 7,
      url: "https://github.com/example/project/pull/7",
      state: "open",
      branch: "export/csv",
      branchUrl: "https://github.com/example/project/tree/export/csv",
    }),
    idea.id,
  );
  db.close();
  const reopened = new Store(dir);
  expect(reopened.idea(idea.id).pullRequest?.checks).toBeNull();
  reopened.close();
});
