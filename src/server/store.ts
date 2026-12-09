/**
 * Everything k-factory remembers, in one SQLite database. It records what the owner chose
 * (Workspaces, the Pipeline, Ideas, overrides) and which Sessions were opened, but never
 * whether a Session is running: tmux is the only record of that (ADR-0001).
 */
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Idea, Stage } from "../shared/api.ts";
import {
  isLaunchChoice,
  LAUNCH_OPTION_NAMES,
  type LaunchOptions,
  type LaunchOverrides,
} from "../shared/launch-options.ts";
import { DEFAULT_STAGES, type SessionPolicy } from "../shared/pipeline.ts";

/** Append only. `PRAGMA user_version` records how many have run. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE workspaces (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL UNIQUE,
    folder     TEXT NOT NULL UNIQUE,
    position   INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE stages (
    id       TEXT PRIMARY KEY,
    name     TEXT NOT NULL,
    position INTEGER NOT NULL,
    prompt   TEXT NOT NULL,
    policy   TEXT NOT NULL,
    model    TEXT NOT NULL,
    effort   TEXT NOT NULL,
    advisor  TEXT NOT NULL
  );
  CREATE TABLE stage_overrides (
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    stage_id     TEXT NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
    option       TEXT NOT NULL,
    value        TEXT NOT NULL,
    PRIMARY KEY (workspace_id, stage_id, option)
  );
  CREATE TABLE ideas (
    id           TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    notes        TEXT NOT NULL DEFAULT '',
    issue        TEXT NOT NULL DEFAULT '',
    stage_id     TEXT REFERENCES stages(id) ON DELETE SET NULL,
    position     INTEGER NOT NULL,
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL
  );
  CREATE TABLE sessions (
    id              TEXT PRIMARY KEY,
    idea_id         TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
    stage_id        TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    model           TEXT NOT NULL,
    effort          TEXT NOT NULL,
    advisor         TEXT NOT NULL,
    created_at      INTEGER NOT NULL
  );
  `,
];

export interface WorkspaceRow {
  id: string;
  name: string;
  folder: string;
}

export interface SessionRow {
  id: string;
  ideaId: string;
  stageId: string;
  conversationId: string;
  launch: LaunchOptions;
  createdAt: number;
}

export class NotFound extends Error {}
export class Conflict extends Error {}

export class Store {
  private readonly db: DatabaseSync;

  constructor(dataDir: string) {
    mkdirSync(dataDir, { recursive: true });
    this.db = new DatabaseSync(join(dataDir, "k-factory.db"));
    this.db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    this.migrate();
  }

  close(): void {
    this.db.close();
  }

  private migrate(): void {
    const row = this.db.prepare("PRAGMA user_version").get() as { user_version: number };
    for (let index = row.user_version; index < MIGRATIONS.length; index++) {
      this.transaction(() => {
        this.db.exec(MIGRATIONS[index] as string);
        this.db.exec(`PRAGMA user_version = ${index + 1}`);
      });
    }
    const stages = this.db.prepare("SELECT COUNT(*) AS n FROM stages").get() as {
      n: number;
    };
    if (stages.n === 0) {
      DEFAULT_STAGES.forEach((stage, position) => {
        this.db
          .prepare(
            "INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .run(
            randomUUID(),
            stage.name,
            position,
            stage.prompt,
            stage.policy,
            stage.launch.model,
            stage.launch.effort,
            stage.launch.advisor,
          );
      });
    }
  }

  private transaction<T>(work: () => T): T {
    this.db.exec("BEGIN");
    try {
      const result = work();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  // --- Workspaces ---

  workspaces(): WorkspaceRow[] {
    return this.db
      .prepare("SELECT id, name, folder FROM workspaces ORDER BY position")
      .all() as unknown as WorkspaceRow[];
  }

  workspace(id: string): WorkspaceRow {
    const row = this.db
      .prepare("SELECT id, name, folder FROM workspaces WHERE id = ?")
      .get(id);
    if (!row) throw new NotFound("No such Workspace");
    return row as unknown as WorkspaceRow;
  }

  createWorkspace(name: string, folder: string): WorkspaceRow {
    const taken = this.db
      .prepare("SELECT name, folder FROM workspaces WHERE name = ? OR folder = ?")
      .get(name, folder) as { name: string; folder: string } | undefined;
    if (taken?.folder === folder)
      throw new Conflict("A Workspace for this folder already exists");
    if (taken) throw new Conflict("That name is taken");
    const id = randomUUID();
    const next = this.db
      .prepare("SELECT COALESCE(MAX(position) + 1, 0) AS p FROM workspaces")
      .get() as { p: number };
    this.db
      .prepare(
        "INSERT INTO workspaces (id, name, folder, position, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run(id, name, folder, next.p, Date.now());
    return { id, name, folder };
  }

  renameWorkspace(id: string, name: string): void {
    this.workspace(id);
    const taken = this.db
      .prepare("SELECT id FROM workspaces WHERE name = ? AND id <> ?")
      .get(name, id);
    if (taken) throw new Conflict("That name is taken");
    this.db.prepare("UPDATE workspaces SET name = ? WHERE id = ?").run(name, id);
  }

  deleteWorkspace(id: string): void {
    this.workspace(id);
    this.db.prepare("DELETE FROM workspaces WHERE id = ?").run(id);
  }

  overrides(workspaceId: string): Record<string, LaunchOverrides> {
    const rows = this.db
      .prepare(
        "SELECT stage_id, option, value FROM stage_overrides WHERE workspace_id = ?",
      )
      .all(workspaceId) as Array<{ stage_id: string; option: string; value: string }>;
    const result: Record<string, LaunchOverrides> = {};
    for (const { stage_id, option, value } of rows) {
      const entry = result[stage_id] ?? {};
      (entry as Record<string, string>)[option] = value;
      result[stage_id] = entry;
    }
    return result;
  }

  /** Replaces a Workspace's overrides for one Stage. An option left out takes the global value. */
  setOverrides(workspaceId: string, stageId: string, overrides: LaunchOverrides): void {
    this.workspace(workspaceId);
    this.stage(stageId);
    this.transaction(() => {
      this.db
        .prepare("DELETE FROM stage_overrides WHERE workspace_id = ? AND stage_id = ?")
        .run(workspaceId, stageId);
      for (const option of LAUNCH_OPTION_NAMES) {
        const value = overrides[option];
        if (value === undefined) continue;
        if (!isLaunchChoice(option, value)) throw new RangeError(`Bad ${option}`);
        this.db
          .prepare(
            "INSERT INTO stage_overrides (workspace_id, stage_id, option, value) VALUES (?, ?, ?, ?)",
          )
          .run(workspaceId, stageId, option, value);
      }
    });
  }

  // --- The Pipeline ---

  stages(): Stage[] {
    const rows = this.db
      .prepare(
        "SELECT id, name, prompt, policy, model, effort, advisor FROM stages ORDER BY position",
      )
      .all() as Array<Record<string, string>>;
    return rows.map(toStage);
  }

  stage(id: string): Stage {
    const row = this.db
      .prepare(
        "SELECT id, name, prompt, policy, model, effort, advisor FROM stages WHERE id = ?",
      )
      .get(id) as Record<string, string> | undefined;
    if (!row) throw new NotFound("No such Stage");
    return toStage(row);
  }

  updateStage(
    id: string,
    change: {
      name?: string;
      prompt?: string;
      policy?: SessionPolicy;
      launch?: LaunchOptions;
    },
  ): void {
    const stage = this.stage(id);
    const next = { ...stage, ...change };
    this.db
      .prepare(
        "UPDATE stages SET name = ?, prompt = ?, policy = ?, model = ?, effort = ?, advisor = ? WHERE id = ?",
      )
      .run(
        next.name,
        next.prompt,
        next.policy,
        next.launch.model,
        next.launch.effort,
        next.launch.advisor,
        id,
      );
  }

  // --- Ideas ---

  ideas(): Idea[] {
    const rows = this.db
      .prepare(
        "SELECT id, workspace_id, title, notes, issue, stage_id, updated_at FROM ideas ORDER BY position",
      )
      .all() as Array<Record<string, string | number | null>>;
    return rows.map(toIdea);
  }

  idea(id: string): Idea {
    const row = this.db
      .prepare(
        "SELECT id, workspace_id, title, notes, issue, stage_id, updated_at FROM ideas WHERE id = ?",
      )
      .get(id) as Record<string, string | number | null> | undefined;
    if (!row) throw new NotFound("No such Idea");
    return toIdea(row);
  }

  createIdea(workspaceId: string, title: string, notes: string): Idea {
    this.workspace(workspaceId);
    const id = randomUUID();
    const now = Date.now();
    const next = this.db
      .prepare("SELECT COALESCE(MAX(position) + 1, 0) AS p FROM ideas")
      .get() as { p: number };
    this.db
      .prepare(
        "INSERT INTO ideas (id, workspace_id, title, notes, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run(id, workspaceId, title, notes, next.p, now, now);
    return this.idea(id);
  }

  updateIdea(
    id: string,
    change: { title?: string; notes?: string; issue?: string; stageId?: string | null },
  ): Idea {
    const idea = this.idea(id);
    if (change.stageId) this.stage(change.stageId);
    const next = { ...idea, ...change };
    this.db
      .prepare(
        "UPDATE ideas SET title = ?, notes = ?, issue = ?, stage_id = ?, updated_at = ? WHERE id = ?",
      )
      .run(next.title, next.notes, next.issue, next.stageId, Date.now(), id);
    return this.idea(id);
  }

  deleteIdea(id: string): void {
    this.idea(id);
    this.db.prepare("DELETE FROM ideas WHERE id = ?").run(id);
  }

  // --- Sessions ---

  sessions(): SessionRow[] {
    const rows = this.db
      .prepare(
        "SELECT id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at FROM sessions ORDER BY created_at",
      )
      .all() as Array<Record<string, string | number>>;
    return rows.map(toSession);
  }

  session(id: string): SessionRow {
    const row = this.db
      .prepare(
        "SELECT id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at FROM sessions WHERE id = ?",
      )
      .get(id) as Record<string, string | number> | undefined;
    if (!row) throw new NotFound("No such Session");
    return toSession(row);
  }

  /** The Idea's most recent Session, if it has had one. */
  lastSession(ideaId: string): SessionRow | undefined {
    const row = this.db
      .prepare(
        "SELECT id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at FROM sessions WHERE idea_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1",
      )
      .get(ideaId) as Record<string, string | number> | undefined;
    return row ? toSession(row) : undefined;
  }

  addSession(session: Omit<SessionRow, "createdAt">): SessionRow {
    const createdAt = Date.now();
    this.db
      .prepare(
        "INSERT INTO sessions (id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        session.id,
        session.ideaId,
        session.stageId,
        session.conversationId,
        session.launch.model,
        session.launch.effort,
        session.launch.advisor,
        createdAt,
      );
    return { ...session, createdAt };
  }
}

function toStage(row: Record<string, string>): Stage {
  return {
    id: row.id as string,
    name: row.name as string,
    prompt: row.prompt as string,
    policy: row.policy as SessionPolicy,
    launch: {
      model: row.model as LaunchOptions["model"],
      effort: row.effort as LaunchOptions["effort"],
      advisor: row.advisor as LaunchOptions["advisor"],
    },
  };
}

function toIdea(row: Record<string, string | number | null>): Idea {
  return {
    id: row.id as string,
    workspaceId: row.workspace_id as string,
    title: row.title as string,
    notes: row.notes as string,
    issue: row.issue as string,
    stageId: (row.stage_id as string | null) ?? null,
    updatedAt: row.updated_at as number,
  };
}

function toSession(row: Record<string, string | number>): SessionRow {
  return {
    id: row.id as string,
    ideaId: row.idea_id as string,
    stageId: row.stage_id as string,
    conversationId: row.conversation_id as string,
    launch: {
      model: row.model as LaunchOptions["model"],
      effort: row.effort as LaunchOptions["effort"],
      advisor: row.advisor as LaunchOptions["advisor"],
    },
    createdAt: row.created_at as number,
  };
}
