/**
 * Everything k-factory remembers, in one SQLite database. It records what the owner chose
 * (Workspaces, the Pipeline, Ideas, overrides) and which Sessions were opened, but never
 * whether a Session is running: tmux is the only record of that (ADR-0001).
 */
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  ChildCount,
  Flow,
  HostSettings,
  Idea,
  IssueSummary,
  Move,
  NotApplied,
  PlanUsage,
  PullRequest,
  Route,
  RouteChange,
  SessionOpen,
  Stage,
  StageChange,
  Ticket,
  UsageWindow,
  WorkspaceSync,
} from "../shared/api.ts";
import {
  CLAUDE_CODE_DEFAULTS,
  LAUNCH_OPTION_NAMES,
  type LaunchOptions,
  type LaunchOverrides,
  sameLaunchOptions,
} from "../shared/launch-options.ts";
import {
  AI_DLC_ROUTES,
  AI_DLC_STAGES,
  DEFAULT_FLOWS,
  DEFAULT_ROUTES,
  DEFAULT_STAGES,
  FIRST_ROUTES,
  FIRST_STAGES,
  type FlowDefinition,
  MATT_FLOWS,
  MATT_FLOWS_ROUTES,
  MATT_FLOWS_STAGES,
  type RouteDefinition,
  type SessionPolicy,
  SMALL_WORK_ROUTES,
  type StageDefinition,
} from "../shared/pipeline.ts";
import { planAt } from "../shared/plan.ts";
import type { PlanLimit } from "./carry-on-after-limit.ts";
import type { IssueOutcome, IssueRef } from "./github.ts";
import { worktreeBranch } from "./idea-worktree.ts";
import type { PlanReading } from "./meters.ts";
import { takeSnapshot } from "./snapshots.ts";
import { stageLabel } from "./stage-label.ts";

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
  `
  -- No foreign keys on the Stages: a Move stays in the History after its Stage is removed.
  CREATE TABLE moves (
    id            TEXT PRIMARY KEY,
    idea_id       TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
    from_stage_id TEXT,
    to_stage_id   TEXT,
    created_at    INTEGER NOT NULL
  );
  CREATE INDEX moves_idea ON moves(idea_id);
  `,
  `
  -- Each time a Session was opened for an Idea, by a Move or by hand. carried_on is 1 when the
  -- open carried on the Idea's running Session rather than starting one.
  CREATE TABLE session_opens (
    id         TEXT PRIMARY KEY,
    idea_id    TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    stage_id   TEXT NOT NULL,
    carried_on INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX session_opens_idea ON session_opens(idea_id);
  INSERT INTO session_opens (id, idea_id, session_id, stage_id, carried_on, created_at)
    SELECT id, idea_id, id, stage_id, 0, created_at FROM sessions;
  `,
  `
  -- Why an Idea has no Issue after entering the Pipeline (#21).
  ALTER TABLE ideas ADD COLUMN issue_error TEXT NOT NULL DEFAULT '';
  -- The Spec and Tickets defaults now name the Idea's Issue; Prompts the Owner edited stay.
  UPDATE stages SET prompt = '/to-spec

Write the spec into {{issue}}: edit that Issue rather than opening a new one.'
    WHERE name = 'Spec' AND prompt = '/to-spec';
  UPDATE stages SET prompt = '/to-tickets {{issue}}

Open the tickets as sub-issues of {{issue}}.'
    WHERE name = 'Tickets' AND prompt = '/to-tickets {{issue}}';
  `,
  `
  -- Done is a state of an Idea, not a Stage (ADR-0007, #23).
  ALTER TABLE ideas ADD COLUMN done_at INTEGER;
  ALTER TABLE moves ADD COLUMN from_done INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE moves ADD COLUMN to_done INTEGER NOT NULL DEFAULT 0;
  -- The Ideas at an install's Done Stage become Done, with the Move recorded; then the Stage
  -- goes, and its Overrides with it.
  UPDATE ideas SET done_at = CAST(unixepoch('subsec') * 1000 AS INTEGER)
    WHERE stage_id IN (SELECT id FROM stages WHERE name = 'Done');
  INSERT INTO moves (id, idea_id, from_stage_id, to_stage_id, created_at, to_done)
    SELECT lower(hex(randomblob(16))), id, stage_id, NULL, done_at, 1
    FROM ideas WHERE done_at IS NOT NULL;
  UPDATE ideas SET stage_id = NULL WHERE done_at IS NOT NULL;
  DELETE FROM stages WHERE name = 'Done';
  `,
  `
  -- Each Stage's routes, in order (#62). A route dies with its Stage and with the Stage it goes
  -- to; to_stage_id NULL finishes the Idea. A Move keeps the route's name as it was.
  CREATE TABLE routes (
    id          TEXT PRIMARY KEY,
    stage_id    TEXT NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    to_stage_id TEXT REFERENCES stages(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL
  );
  CREATE INDEX routes_stage ON routes(stage_id);
  ALTER TABLE moves ADD COLUMN route_name TEXT NOT NULL DEFAULT '';
  `,
  `
  -- The AI-DLC defaults (#83): data only, done by upgradeToAiDlc.
  `,
  `
  -- Matt Pocock's flows (#99): each a line through the shared Stages, in order. A Stage
  -- leaves its Flows when it goes. An Idea is on one Flow, or none in the Idea queue; it is
  -- no foreign key so the column can be dropped, and Flows aren't removed yet.
  CREATE TABLE flows (
    id       TEXT PRIMARY KEY,
    name     TEXT NOT NULL,
    color    TEXT NOT NULL,
    position INTEGER NOT NULL
  );
  CREATE TABLE flow_stages (
    flow_id  TEXT NOT NULL REFERENCES flows(id) ON DELETE CASCADE,
    stage_id TEXT NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (flow_id, stage_id)
  );
  ALTER TABLE ideas ADD COLUMN flow_id TEXT;
  `,
  `
  -- Reading GitHub back (#88). What the board last read from each Idea's Issue, so a sync can
  -- tell a change made on GitHub from one the board made: NULL until it has read the Issue.
  ALTER TABLE ideas ADD COLUMN read_title TEXT;
  ALTER TABLE ideas ADD COLUMN read_body TEXT;
  ALTER TABLE ideas ADD COLUMN read_stage TEXT;
  ALTER TABLE ideas ADD COLUMN read_state TEXT;
  ALTER TABLE ideas ADD COLUMN unknown_stage TEXT NOT NULL DEFAULT '';
  ALTER TABLE moves ADD COLUMN not_planned INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE workspaces ADD COLUMN synced_at INTEGER;
  ALTER TABLE workspaces ADD COLUMN sync_error TEXT NOT NULL DEFAULT '';
  ALTER TABLE workspaces ADD COLUMN local_only INTEGER NOT NULL DEFAULT 0;
  `,
  `
  -- Offline changes (#89). Board changes a sync didn't apply, because GitHub changed the same
  -- field first, as a JSON list of NotApplieds.
  ALTER TABLE ideas ADD COLUMN not_applied TEXT NOT NULL DEFAULT '[]';
  `,
  `
  -- An Idea's tickets (#90), as last read from its Issue's sub-issues: a JSON list of Tickets.
  ALTER TABLE ideas ADD COLUMN tickets TEXT NOT NULL DEFAULT '[]';
  `,
  `
  -- Child Ideas (#91): the Idea whose Issue this one's is a sub-issue of, how many of an Idea's
  -- children are done as JSON, and the open issues blocking it as a JSON list.
  ALTER TABLE ideas ADD COLUMN parent_id TEXT;
  ALTER TABLE ideas ADD COLUMN children TEXT NOT NULL DEFAULT '{"done":0,"total":0}';
  ALTER TABLE ideas ADD COLUMN waiting_on TEXT NOT NULL DEFAULT '[]';
  `,
  `
  -- A decision added on the board whose Issue couldn't go under its parent's (#91): why, until
  -- a later sync puts it there.
  ALTER TABLE ideas ADD COLUMN link_error TEXT NOT NULL DEFAULT '';
  `,
  `
  -- The Implement Stage and the Small Flow (#100): data only, done by upgradeToImplement.
  `,
  `
  -- A Stage's Return Prompt (#101), typed on a return to it in the same conversation. Grill's
  -- default is set by upgradeToReturnPrompts.
  ALTER TABLE stages ADD COLUMN return_prompt TEXT NOT NULL DEFAULT '';
  `,
  `
  -- A Session's conversations (#148, ADR 0026): every one its Claude Code reported, as after
  -- /clear or /resume, kept for Recover. sessions.conversation_id is the latest. Each Session
  -- open records the conversation it was in, so a Return Prompt follows that conversation.
  CREATE TABLE session_conversations (
    session_id      TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    conversation_id TEXT NOT NULL,
    seen_at         INTEGER NOT NULL,
    PRIMARY KEY (session_id, conversation_id)
  );
  INSERT INTO session_conversations (session_id, conversation_id, seen_at)
    SELECT id, conversation_id, created_at FROM sessions;
  ALTER TABLE session_opens ADD COLUMN conversation_id TEXT NOT NULL DEFAULT '';
  UPDATE session_opens SET conversation_id =
    COALESCE((SELECT conversation_id FROM sessions WHERE sessions.id = session_opens.session_id), '');
  `,
  `
  -- When the Owner, or k-factory, closed a Session (#149), so a Stopped one says whether it was
  -- closed or lost with tmux or the Host.
  ALTER TABLE sessions ADD COLUMN closed_at INTEGER;
  `,
  `
  -- When a Session's resume found no conversation and a new one started in its place (#150).
  ALTER TABLE sessions ADD COLUMN conversation_not_found_at INTEGER;
  `,
  `
  -- Prompts waiting for a Session's Claude Code to be ready, so a restart still types them (#151).
  CREATE TABLE owed_prompts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    text TEXT NOT NULL
  );
  `,
  `
  -- The transcript file each conversation's hook reported, so Recover can say whether it is
  -- still on disk (#152). "" when none was reported.
  ALTER TABLE session_conversations ADD COLUMN transcript TEXT NOT NULL DEFAULT '';
  `,
  `
  -- The plan's usage (ticket 166): the newest reading of its windows from any Session's status
  -- line, so it outlives that Session, and the last stop on the rate limit with the reset it
  -- waits for. One row. Times in ms since the epoch.
  CREATE TABLE plan_usage (
    id                  INTEGER PRIMARY KEY CHECK (id = 1),
    five_hour_percent   REAL,
    five_hour_resets_at INTEGER,
    seven_day_percent   REAL,
    seven_day_resets_at INTEGER,
    read_at             INTEGER,
    limited_at          INTEGER,
    limited_until       INTEGER
  );
  INSERT INTO plan_usage (id) VALUES (1);
  `,
  `
  -- When the Owner said Not now to a Workspace's skills setup (ticket 198); null until then.
  ALTER TABLE workspaces ADD COLUMN skills_declined_at INTEGER;
  `,
  `
  -- A Session belongs to an Idea at a Stage, or to a Workspace as a Workspace Session (ticket
  -- 199, ADR 0031), never both. SQLite can't loosen NOT NULL in place, so the table is rebuilt
  -- with foreign keys off (FOREIGN_KEYS_OFF): every row stays, and so does all that points at it.
  CREATE TABLE sessions_new (
    id              TEXT PRIMARY KEY,
    idea_id         TEXT REFERENCES ideas(id) ON DELETE CASCADE,
    stage_id        TEXT,
    workspace_id    TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    conversation_id TEXT NOT NULL,
    model           TEXT NOT NULL,
    effort          TEXT NOT NULL,
    advisor         TEXT NOT NULL,
    created_at      INTEGER NOT NULL,
    closed_at       INTEGER,
    conversation_not_found_at INTEGER,
    CHECK ((idea_id IS NULL) <> (workspace_id IS NULL)),
    CHECK ((idea_id IS NULL) = (stage_id IS NULL))
  );
  INSERT INTO sessions_new (id, idea_id, stage_id, conversation_id, model, effort, advisor,
      created_at, closed_at, conversation_not_found_at)
    SELECT id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at,
      closed_at, conversation_not_found_at FROM sessions;
  DROP TABLE sessions;
  ALTER TABLE sessions_new RENAME TO sessions;
  `,
  `
  -- A Flow's one line on when to pick it (ticket 253), shown where an Idea starts on a Flow and
  -- edited in Settings. Matt Pocock's Flows get theirs by name, as frozen literals; Flows
  -- couldn't be edited before, so none of these is the Owner's. Any other Flow gets none.
  ALTER TABLE flows ADD COLUMN description TEXT NOT NULL DEFAULT '';
  UPDATE flows SET description = CASE name
    WHEN 'Grill' THEN 'Most Ideas: grill, spec, tickets, build, review'
    WHEN 'Small' THEN 'Work with no tickets: grill, implement, review'
    WHEN 'Wayfinder' THEN 'Too big to grill at once: chart a map first'
    WHEN 'Triage' THEN 'An Issue someone else opened: triage, then implement'
    WHEN 'Diagnose' THEN 'A bug: find the cause, fix it, review'
    WHEN 'Prototype' THEN 'A question a quick prototype answers'
    WHEN 'Research' THEN 'A question reading up answers'
    WHEN 'Decide' THEN 'One decision of a map, grilled on its own'
    ELSE '' END;
  `,
  `
  -- The Issue of a deleted Idea, kept until GitHub has closed it (ticket 332), so a close that
  -- failed, or a restart before it ran, doesn't let the next sync bring the Idea back.
  CREATE TABLE retired_issues (
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    folder       TEXT NOT NULL,
    number       INTEGER NOT NULL,
    PRIMARY KEY (folder, number)
  );
  `,
  `
  -- The pull request that closes an Idea's Issue (ticket 456), as last read: JSON, or NULL for none.
  ALTER TABLE ideas ADD COLUMN pull_request TEXT;
  `,
  `
  -- Where the Workspace's Issues are on GitHub (ticket 256), as last read; '' until a read finds one.
  ALTER TABLE workspaces ADD COLUMN issues_url TEXT NOT NULL DEFAULT '';
  `,
  `
  -- The name of the Idea's own worktree (ticket 655, ADR 0061), set at its first Session in a git
  -- Workspace; NULL while it has none, and for an Idea whose Sessions run in the Workspace's folder.
  ALTER TABLE ideas ADD COLUMN worktree TEXT;
  `,
  `
  -- Carry on after limit (ticket 656): the stop on the rate limit a Session was last carried on
  -- from, as its pane noted it, and when. The Host's own settings, one row: carrying on is on.
  ALTER TABLE sessions ADD COLUMN limit_answered INTEGER;
  ALTER TABLE sessions ADD COLUMN limit_carried_on_at INTEGER;
  CREATE TABLE host_settings (
    id                   INTEGER PRIMARY KEY CHECK (id = 1),
    carry_on_after_limit INTEGER NOT NULL DEFAULT 1
  );
  INSERT INTO host_settings (id) VALUES (1);
  `,
  `
  -- Compact first (ticket 658): an owed item can be a /compact to send before the Prompts after
  -- it, with the pane's count of compactions when it was sent; NULL until then.
  ALTER TABLE owed_prompts ADD COLUMN compact INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE owed_prompts ADD COLUMN sent_at_compactions INTEGER;
  `,
  `
  -- The Ticket a Session was opened to build on its own (ticket 659); NULL for any other.
  ALTER TABLE sessions ADD COLUMN ticket INTEGER;
  `,
];

/** The migration that adds routes; every install, new or old, gets its first routes then. */
const ROUTES_MIGRATION = 5;
/** The migration that brings every install, new or old, onto the AI-DLC defaults (#83). */
const AI_DLC_MIGRATION = 6;
/** The migration that brings every install onto Matt Pocock's flows (#99). */
const FLOWS_MIGRATION = 7;
/** The migration that adds Implement for work with no tickets (#100). */
const IMPLEMENT_MIGRATION = 13;
/** The migration that adds Return Prompts and gives Grill its default (#101). */
const RETURN_PROMPT_MIGRATION = 14;
/** The migration that lets a Session belong to a Workspace (ticket 199). */
const WORKSPACE_SESSION_MIGRATION = 22;
/**
 * Migrations that rebuild a table others point at, so they run with foreign keys off: with
 * them on, dropping the old table would delete every row that points at it.
 */
const FOREIGN_KEYS_OFF: ReadonlySet<number> = new Set([WORKSPACE_SESSION_MIGRATION]);

export interface WorkspaceRow {
  id: string;
  name: string;
  folder: string;
}

/** An Idea's Issue as the board last read it from GitHub. */
export interface IssueRead {
  title: string;
  body: string;
  /** Its one `stage:` label, or "" when it has none. */
  stage: string;
  state: "open" | "closed";
}

/** An Idea as read to place it on a Flow. */
type PlacedIdea = { id: string; stageId: string | null; doneAt: number | null };

/** A route with the Stage it starts at. */
interface RouteRow extends Route {
  stageId: string;
}

/**
 * A Session as recorded. It belongs to an Idea at a Stage, or, as a Workspace Session, to a
 * Workspace (ADR 0031): exactly one of `ideaId` and `workspaceId` is set, and `stageId` goes
 * with `ideaId`.
 */
export interface SessionRow {
  id: string;
  ideaId: string | null;
  stageId: string | null;
  workspaceId: string | null;
  conversationId: string;
  launch: LaunchOptions;
  createdAt: number;
  /** The Ticket it builds on its own (ticket 659); null for any other. */
  ticket: number | null;
}

/** A Session to record: an Idea's at a Stage, or a Workspace's. */
export type NewSessionRow = Pick<SessionRow, "id" | "conversationId" | "launch"> &
  ({ ideaId: string; stageId: string; ticket?: number } | { workspaceId: string });

/** A conversation one of an Idea's Sessions had, as Recover lists it (#152). */
export interface ConversationRow {
  conversationId: string;
  sessionId: string;
  stage: string;
  /** The Launch options of the Session that reported it. */
  launch: LaunchOptions;
  seenAt: number;
  /** The transcript file its hook reported, or "". */
  transcript: string;
}

/** Stage names match ignoring case. */
const stageKey = (name: string) => name.toLowerCase();

/** Default routes keyed by their Stage's name, ignoring case. */
function byStageKey(
  routes: ReadonlyMap<string, readonly RouteDefinition[]>,
): Map<string, readonly RouteDefinition[]> {
  return new Map([...routes].map(([name, list]) => [stageKey(name), list]));
}

/**
 * A Stage's default routes from `defaults`, as Stage ids, skipping any whose target Stage
 * doesn't exist. Names match ignoring case.
 */
function resolveRoutes(
  defaults: ReadonlyMap<string, readonly RouteDefinition[]>,
  stageName: string,
  idOf: ReadonlyMap<string, string>,
): Array<{ name: string; toStageId: string | null }> {
  const routes = byStageKey(defaults).get(stageKey(stageName)) ?? [];
  return routes.flatMap((route): Array<{ name: string; toStageId: string | null }> => {
    if (route.to === null) return [{ name: route.name, toStageId: null }];
    const id = idOf.get(stageKey(route.to));
    return id === undefined ? [] : [{ name: route.name, toStageId: id }];
  });
}

export class NotFound extends Error {}
/** The database was written by a newer k-factory than this one (ADR 0052): it isn't opened. */
export class NewerDatabase extends Error {}
export class Conflict extends Error {}

/** A Prompt still to be typed into a Session, kept across a restart (#151). */
export interface OwedPrompt {
  id: number;
  sessionId: string;
  text: string;
  /**
   * A `/compact` to send before the Prompts owed after it (ticket 658), with the pane's count of
   * compactions when it was sent, null until then; null for a Prompt to type.
   */
  compaction: { sentAt: number | null } | null;
}

export class Store {
  private readonly db: DatabaseSync;

  constructor(dataDir: string) {
    mkdirSync(dataDir, { recursive: true });
    this.db = new DatabaseSync(join(dataDir, "k-factory.db"));
    try {
      this.db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
      this.migrate(dataDir);
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  close(): void {
    this.db.close();
  }

  /**
   * Runs the migrations this database hasn't had. One that already has a schema gets a Snapshot
   * first (ADR 0052), and nothing migrates when the Snapshot can't be written. One a newer
   * version wrote is refused before either.
   */
  private migrate(dataDir: string): void {
    const row = this.db.prepare("PRAGMA user_version").get() as { user_version: number };
    if (row.user_version > MIGRATIONS.length) {
      throw new NewerDatabase(
        `${join(dataDir, "k-factory.db")} has schema ${row.user_version}, but this version of k-factory knows ${MIGRATIONS.length}: a newer version wrote it. Update this checkout to the newest main, or put back a Snapshot from ${join(dataDir, "backups")} (docs/setup.md, Updates). Nothing was changed.`,
      );
    }
    if (row.user_version > 0 && row.user_version < MIGRATIONS.length) {
      takeSnapshot(this.db, dataDir, row.user_version);
    }
    for (let index = row.user_version; index < MIGRATIONS.length; index++) {
      // Only outside a transaction does this take effect.
      const keysOff = FOREIGN_KEYS_OFF.has(index);
      if (keysOff) this.db.exec("PRAGMA foreign_keys = OFF");
      try {
        this.runMigration(index);
      } finally {
        if (keysOff) this.db.exec("PRAGMA foreign_keys = ON");
      }
    }
  }

  private runMigration(index: number): void {
    this.transaction(() => {
      this.db.exec(MIGRATIONS[index] as string);
      // Only a new install gets a Pipeline here, with the tables that hold it: the Owner may
      // later remove every Stage. It starts on the first Pipeline and is upgraded like any
      // other install, so there is one way to reach today's defaults.
      if (index === 0) {
        for (const stage of FIRST_STAGES) this.insertStage(stage);
      }
      if (index === ROUTES_MIGRATION) this.insertFirstRoutes();
      if (index === AI_DLC_MIGRATION) this.upgradeToAiDlc();
      if (index === FLOWS_MIGRATION) this.upgradeToFlows();
      if (index === IMPLEMENT_MIGRATION) this.upgradeToImplement();
      if (index === RETURN_PROMPT_MIGRATION) this.upgradeToReturnPrompts();
      if (FOREIGN_KEYS_OFF.has(index)) this.assertForeignKeys();
      this.db.exec(`PRAGMA user_version = ${index + 1}`);
    });
  }

  /** Throws if a row points at one that isn't there, as foreign keys would have refused. */
  private assertForeignKeys(): void {
    const broken = this.db.prepare("PRAGMA foreign_key_check").all();
    if (broken.length > 0) {
      throw new Error(`A migration broke ${broken.length} foreign key(s)`);
    }
  }

  /** Writes a Stage, as given, at the end of the Pipeline, and returns its id. No checks. */
  private insertStage(stage: StageDefinition): string {
    const id = randomUUID();
    const next = this.db
      .prepare("SELECT COALESCE(MAX(position) + 1, 0) AS p FROM stages")
      .get() as { p: number };
    this.db
      .prepare(
        "INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        id,
        stage.name,
        next.p,
        stage.prompt,
        stage.policy,
        stage.launch.model,
        stage.launch.effort,
        stage.launch.advisor,
      );
    // Before migration 14 there is no column for it, and no Stage defined before then has one.
    if (stage.returnPrompt) this.updateStage(id, { returnPrompt: stage.returnPrompt });
    return id;
  }

  /**
   * Gives each Stage the first defaults' routes, keeping those whose target Stage exists
   * (#61); names match ignoring case, as Stage names do. A Stage left with no way forward
   * goes to the next Stage, and the last Stage can always finish.
   */
  private insertFirstRoutes(): void {
    const stages = this.stages();
    const position = new Map(stages.map((stage, index) => [stage.id, index]));
    const idOf = this.stageIdsByKey();
    stages.forEach((stage, index) => {
      const routes = resolveRoutes(FIRST_ROUTES, stage.name, idOf);
      const forward = routes.some(
        (r) => r.toStageId === null || (position.get(r.toStageId) ?? -1) > index,
      );
      if (!forward)
        routes.unshift({ name: "", toStageId: stages[index + 1]?.id ?? null });
      for (const route of routes) this.insertRoute(stage.id, route.name, route.toStageId);
    });
  }

  /** Each Stage's id, by its name ignoring case. */
  private stageIdsByKey(): Map<string, string> {
    return new Map(this.stages().map((s) => [stageKey(s.name), s.id]));
  }

  /**
   * Brings the Pipeline onto the AI-DLC defaults (#83) without undoing the Owner's work (ADR
   * 0009): unedited parts of the first-install Stages take the new defaults, the new Stages
   * are added, and routes follow.
   */
  private upgradeToAiDlc(): void {
    const untouchedRoutes = this.stagesWithFirstRoutes();
    this.upgradeStages(FIRST_STAGES, AI_DLC_STAGES);
    const added = this.addNewStages(FIRST_STAGES, AI_DLC_STAGES);
    const idOf = this.stageIdsByKey();
    for (const stage of this.stages()) {
      const defaults = resolveRoutes(AI_DLC_ROUTES, stage.name, idOf);
      if (added.has(stage.id) || untouchedRoutes.has(stage.id)) {
        for (const route of stage.routes) this.deleteRoute(route.id);
        for (const route of defaults)
          this.insertRoute(stage.id, route.name, route.toStageId);
        continue;
      }
      // An edited Stage keeps its routes, and gains the default ones to the new Stages.
      const names = new Set(stage.routes.map((r) => r.name.toLowerCase()));
      for (const route of defaults) {
        if (route.toStageId === null || !added.has(route.toStageId)) continue;
        if (names.has(route.name.toLowerCase())) continue;
        this.insertRoute(stage.id, route.name, route.toStageId);
      }
    }
  }

  /** The Stages whose routes are still exactly their first defaults, by name and target. */
  private stagesWithFirstRoutes(): Set<string> {
    const stages = this.stages();
    const keyOf = new Map(stages.map((s) => [s.id, stageKey(s.name)]));
    const sameRoute = (route: Route, first: RouteDefinition) =>
      route.name === first.name &&
      (route.toStageId === null
        ? first.to === null
        : first.to !== null && keyOf.get(route.toStageId) === stageKey(first.to));
    return new Set(
      stages
        .filter((stage) => {
          const first = byStageKey(FIRST_ROUTES).get(stageKey(stage.name));
          return (
            first !== undefined &&
            first.length === stage.routes.length &&
            stage.routes.every((route, i) =>
              sameRoute(route, first[i] as RouteDefinition),
            )
          );
        })
        .map((s) => s.id),
    );
  }

  /** A Stage that `previous` defined takes `next`'s value for each of its Prompt, policy and
   * Launch options that is still as `previous` had it. */
  private upgradeStages(
    previous: readonly StageDefinition[],
    upgraded: readonly StageDefinition[],
  ): void {
    const before = new Map(previous.map((s) => [stageKey(s.name), s]));
    const after = new Map(upgraded.map((s) => [stageKey(s.name), s]));
    for (const stage of this.stages()) {
      const was = before.get(stageKey(stage.name));
      const now = after.get(stageKey(stage.name));
      if (!was || !now) continue;
      this.updateStage(stage.id, {
        prompt: stage.prompt === was.prompt ? now.prompt : stage.prompt,
        policy: stage.policy === was.policy ? now.policy : stage.policy,
        launch: sameLaunchOptions(stage.launch, was.launch) ? now.launch : stage.launch,
      });
    }
  }

  /**
   * Adds the Stages `upgraded` defines and `previous` didn't, each after the Stage before it
   * in `upgraded`, unless a Stage already has the name. A Stage of `previous` the Owner
   * removed or renamed doesn't come back. Returns the added Stages' ids.
   */
  private addNewStages(
    previous: readonly StageDefinition[],
    upgraded: readonly StageDefinition[],
  ): Set<string> {
    const previousNames = new Set(previous.map((s) => stageKey(s.name)));
    const order = this.stages().map((s) => ({ id: s.id, key: stageKey(s.name) }));
    const added = new Set<string>();
    upgraded.forEach((definition, index) => {
      const key = stageKey(definition.name);
      if (previousNames.has(key) || order.some((s) => s.key === key)) return;
      const id = this.insertStage(definition);
      added.add(id);
      const before = upgraded
        .slice(0, index)
        .reverse()
        .map((s) => order.findIndex((o) => o.key === stageKey(s.name)))
        .find((at) => at >= 0);
      order.splice(before === undefined ? order.length : before + 1, 0, { id, key });
    });
    const place = this.db.prepare("UPDATE stages SET position = ? WHERE id = ?");
    order.forEach(({ id }, position) => {
      place.run(position, id);
    });
    return added;
  }

  /**
   * Brings the Pipeline onto Matt Pocock's flows (#99), keeping the Owner's work as the
   * AI-DLC upgrade did: the new Stages come with their routes, an unedited Wayfind Prompt
   * resolves one ticket, Grill's map route goes to Chart where it still goes to Wayfind, the
   * Flows are drawn through the Stages that exist, and each Idea joins a Flow by its Stage.
   */
  private upgradeToFlows(): void {
    this.upgradeStages(AI_DLC_STAGES, MATT_FLOWS_STAGES);
    const added = this.addNewStages(AI_DLC_STAGES, MATT_FLOWS_STAGES);
    const idOf = this.stageIdsByKey();
    this.insertDefaultRoutes(MATT_FLOWS_ROUTES, added, idOf);
    const [grill, chart, wayfind] = ["Grill", "Chart", "Wayfind"].map((name) =>
      idOf.get(stageKey(name)),
    );
    if (grill !== undefined && chart !== undefined && wayfind !== undefined) {
      this.db
        .prepare(
          "UPDATE routes SET to_stage_id = ? WHERE stage_id = ? AND name = ? AND to_stage_id = ?",
        )
        .run(chart, grill, "Too big: chart a map", wayfind);
    }
    this.insertDefaultFlows(MATT_FLOWS, idOf);
    this.placeIdeasOnFlows();
  }

  /** Gives each of the `added` Stages its routes from `defaults`. */
  private insertDefaultRoutes(
    defaults: ReadonlyMap<string, readonly RouteDefinition[]>,
    added: ReadonlySet<string>,
    idOf: ReadonlyMap<string, string>,
  ): void {
    for (const stage of this.stages()) {
      if (!added.has(stage.id)) continue;
      for (const route of resolveRoutes(defaults, stage.name, idOf))
        this.insertRoute(stage.id, route.name, route.toStageId);
    }
  }

  /**
   * Adds Implement for work with no tickets (#100), keeping the Owner's work as the Flows
   * upgrade did: Implement comes after Build with its route; small work's routes go to it
   * where they still go to Build by their default names, and Review gains a way back to it
   * where its "Changes requested" still goes to Build; Small is drawn after Grill, Triage's
   * line runs through Implement, and an Idea left at a Stage its line no longer reaches joins
   * the first line that does.
   */
  private upgradeToImplement(): void {
    this.upgradeStages(MATT_FLOWS_STAGES, DEFAULT_STAGES);
    const added = this.addNewStages(MATT_FLOWS_STAGES, DEFAULT_STAGES);
    const idOf = this.stageIdsByKey();
    this.insertDefaultRoutes(DEFAULT_ROUTES, added, idOf);
    const build = idOf.get(stageKey("Build"));
    const implement = idOf.get(stageKey("Implement"));
    if (build !== undefined && implement !== undefined)
      this.sendSmallWorkToImplement(build, implement, idOf);
    this.redrawFlows(idOf);
    this.moveIdeasOffLinesThatMissThem();
  }

  /** Gives each Stage the Return Prompt its default has (#101); the field is new, so none is the Owner's. */
  private upgradeToReturnPrompts(): void {
    const idOf = this.stageIdsByKey();
    for (const definition of DEFAULT_STAGES) {
      const id = idOf.get(stageKey(definition.name));
      if (id !== undefined && definition.returnPrompt)
        this.updateStage(id, { returnPrompt: definition.returnPrompt });
    }
  }

  /**
   * Points #99's small-work Routes and Review's "Changes requested" at Implement, where they
   * still go to Build as #99 drew them; a Route the Owner changed stays theirs.
   */
  private sendSmallWorkToImplement(
    build: string,
    implement: string,
    idOf: ReadonlyMap<string, string>,
  ): void {
    const pointAtImplement = this.db.prepare(
      "UPDATE routes SET to_stage_id = ? WHERE stage_id = ? AND name = ? AND to_stage_id = ?",
    );
    for (const { stage, name } of SMALL_WORK_ROUTES) {
      const from = idOf.get(stageKey(stage));
      if (from !== undefined) pointAtImplement.run(implement, from, name, build);
    }
    const review = idOf.get(stageKey("Review"));
    const changesRequested = this.stages()
      .find((stage) => stage.id === review)
      ?.routes.filter((route) => route.name === "Changes requested");
    if (
      review !== undefined &&
      changesRequested?.some((route) => route.toStageId === build) &&
      !changesRequested.some((route) => route.toStageId === implement)
    )
      this.insertRoute(review, "Changes requested", implement);
  }

  /**
   * Draws #100's Flows over #99's: the Flows #99 drew take today's Stages, and today's new
   * Flows are added in their places. Flows can't be edited yet, so nothing of the Owner's is
   * lost.
   */
  private redrawFlows(idOf: ReadonlyMap<string, string>): void {
    const existing = new Map(this.flows().map((flow) => [flow.name, flow.id]));
    const placeFlow = this.db.prepare("UPDATE flows SET position = ? WHERE id = ?");
    const clearStages = this.db.prepare("DELETE FROM flow_stages WHERE flow_id = ?");
    DEFAULT_FLOWS.forEach((flow, position) => {
      const stageIds = flow.stages.flatMap((name) => idOf.get(stageKey(name)) ?? []);
      const id = existing.get(flow.name);
      if (id === undefined) {
        if (stageIds.length > 0) this.insertFlow(flow, stageIds, position);
        return;
      }
      placeFlow.run(position, id);
      clearStages.run(id);
      this.insertFlowStages(id, stageIds);
    });
  }

  /** Ideas on a line that no longer reaches their Stage, or Done Stage, join the first that does. */
  private moveIdeasOffLinesThatMissThem(): void {
    const stagesOnFlow = new Map(
      this.flows().map((flow) => [flow.id, new Set(flow.stageIds)]),
    );
    const place = this.db.prepare("UPDATE ideas SET flow_id = ? WHERE id = ?");
    const ideas = this.db
      .prepare(
        "SELECT id, stage_id AS stageId, done_at AS doneAt, flow_id AS flowId FROM ideas WHERE flow_id IS NOT NULL",
      )
      .all() as Array<PlacedIdea & { flowId: string }>;
    for (const idea of ideas) {
      const stageId = this.stageToPlaceBy(idea);
      if (stageId === null || stagesOnFlow.get(idea.flowId)?.has(stageId)) continue;
      place.run(this.flowFor(stageId, null), idea.id);
    }
  }

  /** Writes `flows` through the Stages that exist; a Flow with none is left out. */
  private insertDefaultFlows(
    flows: readonly FlowDefinition[],
    idOf: ReadonlyMap<string, string>,
  ): void {
    let position = 0;
    for (const flow of flows) {
      const stageIds = flow.stages.flatMap((name) => idOf.get(stageKey(name)) ?? []);
      if (stageIds.length > 0) this.insertFlow(flow, stageIds, position++);
    }
  }

  private insertFlow(
    flow: FlowDefinition,
    stageIds: readonly string[],
    position: number,
  ): void {
    const id = randomUUID();
    this.db
      .prepare("INSERT INTO flows (id, name, color, position) VALUES (?, ?, ?, ?)")
      .run(id, flow.name, flow.color, position);
    this.insertFlowStages(id, stageIds);
  }

  private insertFlowStages(flowId: string, stageIds: readonly string[]): void {
    const insert = this.db.prepare(
      "INSERT INTO flow_stages (flow_id, stage_id, position) VALUES (?, ?, ?)",
    );
    stageIds.forEach((stageId, at) => {
      insert.run(flowId, stageId, at);
    });
  }

  /** Puts each Idea on the first Flow with its Stage, a Done one by the Stage it left. */
  private placeIdeasOnFlows(): void {
    const place = this.db.prepare("UPDATE ideas SET flow_id = ? WHERE id = ?");
    // The columns as they were at this migration, not today's IDEA_COLUMNS, which later
    // migrations add to.
    const ideas = this.db
      .prepare(
        "SELECT id, stage_id AS stageId, done_at AS doneAt FROM ideas ORDER BY position",
      )
      .all() as PlacedIdea[];
    for (const idea of ideas) {
      const stageId = this.stageToPlaceBy(idea);
      place.run(stageId === null ? null : this.flowFor(stageId, null), idea.id);
    }
  }

  /** The Stage that decides an Idea's Flow: its own, or for a Done Idea the one it left. */
  private stageToPlaceBy(idea: PlacedIdea): string | null {
    if (idea.stageId !== null) return idea.stageId;
    if (idea.doneAt === null) return null;
    const last = this.db
      .prepare(
        "SELECT from_stage_id AS stage FROM moves WHERE idea_id = ? AND to_done = 1 ORDER BY created_at DESC, rowid DESC LIMIT 1",
      )
      .get(idea.id) as { stage: string | null } | undefined;
    return last?.stage ?? null;
  }

  /** Writes a route at the end of its Stage's routes. No checks. */
  private insertRoute(stageId: string, name: string, to: string | null): Route {
    const id = randomUUID();
    const next = this.db
      .prepare(
        "SELECT COALESCE(MAX(position) + 1, 0) AS p FROM routes WHERE stage_id = ?",
      )
      .get(stageId) as { p: number };
    this.db
      .prepare(
        "INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES (?, ?, ?, ?, ?)",
      )
      .run(id, stageId, name, to, next.p);
    return this.route(id);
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

  /** The folder of the Workspace added last, where the folder picker opens (ticket 7). */
  newestWorkspaceFolder(): string | undefined {
    const row = this.db
      .prepare(
        "SELECT folder FROM workspaces ORDER BY created_at DESC, rowid DESC LIMIT 1",
      )
      .get() as { folder: string } | undefined;
    return row?.folder;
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

  /** How the Workspace's last read of GitHub went. */
  workspaceSync(id: string): WorkspaceSync {
    const row = this.db
      .prepare(
        "SELECT synced_at, sync_error, local_only, issues_url FROM workspaces WHERE id = ?",
      )
      .get(id) as
      | {
          synced_at: number | null;
          sync_error: string;
          local_only: number;
          issues_url: string;
        }
      | undefined;
    if (!row) throw new NotFound("No such Workspace");
    return {
      syncedAt: row.synced_at ?? null,
      syncError: row.sync_error,
      localOnly: row.local_only === 1,
      issuesUrl: row.issues_url,
    };
  }

  /** Keeps where the Workspace's Issues are on GitHub, as a read just found (ticket 256). */
  setIssuesUrl(id: string, issuesUrl: string): void {
    this.workspace(id);
    this.db
      .prepare("UPDATE workspaces SET issues_url = ? WHERE id = ?")
      .run(issuesUrl, id);
  }

  /** Records a read of GitHub: when it worked, or why it didn't, keeping the last good time. */
  setWorkspaceSync(
    id: string,
    read: { at: number } | { error: string; localOnly: boolean },
  ) {
    this.workspace(id);
    if ("at" in read) {
      this.db
        .prepare(
          "UPDATE workspaces SET synced_at = ?, sync_error = '', local_only = 0 WHERE id = ?",
        )
        .run(read.at, id);
    } else {
      this.db
        .prepare("UPDATE workspaces SET sync_error = ?, local_only = ? WHERE id = ?")
        .run(read.error, read.localOnly ? 1 : 0, id);
    }
  }

  /** Whether the Owner said Not now to the Workspace's skills setup (ticket 198). */
  skillsSetupDeclined(id: string): boolean {
    const row = this.db
      .prepare("SELECT skills_declined_at FROM workspaces WHERE id = ?")
      .get(id) as { skills_declined_at: number | null } | undefined;
    if (!row) throw new NotFound("No such Workspace");
    return row.skills_declined_at !== null;
  }

  /** Keeps the Owner's Not now to the Workspace's skills setup; a second one keeps the first. */
  declineSkillsSetup(id: string): void {
    this.workspace(id);
    this.db
      .prepare(
        "UPDATE workspaces SET skills_declined_at = COALESCE(skills_declined_at, ?) WHERE id = ?",
      )
      .run(Date.now(), id);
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
      .prepare(`SELECT ${STAGE_COLUMNS} FROM stages ORDER BY position`)
      .all() as Array<Record<string, string>>;
    const routes = this.routeRows();
    return rows.map((row) =>
      toStage(
        row,
        routes.filter((route) => route.stageId === row.id),
      ),
    );
  }

  stage(id: string): Stage {
    const row = this.db
      .prepare(`SELECT ${STAGE_COLUMNS} FROM stages WHERE id = ?`)
      .get(id) as Record<string, string> | undefined;
    if (!row) throw new NotFound("No such Stage");
    return toStage(row, this.routeRows(id));
  }

  // --- Flows ---

  /** Every Flow in order, each with its Stages in order. */
  flows(): Flow[] {
    // Every column, as upgrades read Flows before migration 23 gave them a line.
    const rows = this.db.prepare("SELECT * FROM flows ORDER BY position").all() as Array<{
      id: string;
      name: string;
      color: string;
      description?: string;
    }>;
    const flowStages = this.db
      .prepare("SELECT flow_id, stage_id FROM flow_stages ORDER BY position")
      .all() as Array<{ flow_id: string; stage_id: string }>;
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      color: row.color as Flow["color"],
      description: row.description ?? "",
      stageIds: flowStages.filter((s) => s.flow_id === row.id).map((s) => s.stage_id),
    }));
  }

  /** Gives a Flow its one line on when to pick it (ticket 253). */
  updateFlow(id: string, change: { description: string }): void {
    const { changes } = this.db
      .prepare("UPDATE flows SET description = ? WHERE id = ?")
      .run(change.description, id);
    if (changes === 0) throw new NotFound("No such Flow");
  }

  flow(id: string): Flow {
    const found = this.flows().find((f) => f.id === id);
    if (!found) throw new NotFound("No such Flow");
    return found;
  }

  /** The Stage a Flow starts at, where picking the Flow puts an Idea. */
  flowStart(id: string): string {
    const flow = this.flow(id);
    const first = flow.stageIds[0];
    if (first === undefined) throw new Conflict(`${flow.name} has no Stages`);
    return first;
  }

  /**
   * The Flow an Idea on `current` is on at `stageId`: the same one while it goes through the
   * Stage, else the first Flow that does, else none.
   */
  private flowFor(stageId: string, current: string | null): string | null {
    const flows = this.flows();
    const keeps = flows.find((f) => f.id === current)?.stageIds.includes(stageId);
    if (keeps) return current;
    return flows.find((f) => f.stageIds.includes(stageId))?.id ?? null;
  }

  /**
   * Adds a Stage at the end of the Pipeline, with an empty Prompt, the Fresh policy and
   * Claude Code's own Launch options, for the Owner to fill in.
   */
  addStage(name: string): Stage {
    this.assertStageNameFree(name);
    return this.stage(
      this.insertStage({
        name,
        prompt: "",
        policy: "fresh",
        launch: CLAUDE_CODE_DEFAULTS,
      }),
    );
  }

  updateStage(id: string, change: StageChange): void {
    const stage = this.stage(id);
    if (change.name !== undefined) this.assertStageNameFree(change.name, id);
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
    // Written only when given, so the upgrades before migration 14, which has its column,
    // can still change a Stage.
    if (change.returnPrompt !== undefined)
      this.db
        .prepare("UPDATE stages SET return_prompt = ? WHERE id = ?")
        .run(change.returnPrompt, id);
  }

  /** Puts the Stages in this order. `ids` must name every Stage exactly once. */
  reorderStages(ids: readonly string[]): void {
    const current = this.stages().map((s) => s.id);
    assertSameIds(current, ids, "The order must name every Stage exactly once");
    this.transaction(() => {
      const update = this.db.prepare("UPDATE stages SET position = ? WHERE id = ?");
      ids.forEach((id, position) => {
        update.run(position, id);
      });
    });
  }

  /**
   * Removes an empty Stage and its Overrides. Moves and Session opens keep its id. A Stage
   * that holds Ideas is refused, naming each Idea and its Workspace.
   */
  deleteStage(id: string): void {
    const stage = this.stage(id);
    const held = this.db
      .prepare(
        "SELECT ideas.title AS title, workspaces.name AS workspace FROM ideas JOIN workspaces ON workspaces.id = ideas.workspace_id WHERE ideas.stage_id = ? ORDER BY ideas.position",
      )
      .all(id) as Array<{ title: string; workspace: string }>;
    if (held.length > 0) {
      const names = held.map((h) => `${h.title} (${h.workspace})`).join(", ");
      throw new Conflict(`${stage.name} holds ${names}. Move them first.`);
    }
    this.db.prepare("DELETE FROM stages WHERE id = ?").run(id);
  }

  // --- Routes ---

  /** Every route, or one Stage's, in order. */
  private routeRows(stageId?: string): RouteRow[] {
    const rows = (
      stageId === undefined
        ? this.db.prepare(`SELECT ${ROUTE_COLUMNS} FROM routes ORDER BY position`).all()
        : this.db
            .prepare(
              `SELECT ${ROUTE_COLUMNS} FROM routes WHERE stage_id = ? ORDER BY position`,
            )
            .all(stageId)
    ) as Array<Record<string, string | null>>;
    return rows.map(toRouteRow);
  }

  route(id: string): RouteRow {
    const row = this.db
      .prepare(`SELECT ${ROUTE_COLUMNS} FROM routes WHERE id = ?`)
      .get(id) as Record<string, string | null> | undefined;
    if (!row) throw new NotFound("No such Route");
    return toRouteRow(row);
  }

  /** Adds a Route at the end of a Stage's Routes, to another Stage or, with null, to Done. */
  addRoute(stageId: string, name: string, to: string | null): Route {
    this.stage(stageId);
    this.assertRouteTarget(stageId, to);
    return this.insertRoute(stageId, name, to);
  }

  /** Renames a Route or changes where it goes; it keeps its place among its Stage's Routes. */
  updateRoute(id: string, change: RouteChange): void {
    const route = this.route(id);
    if (change.to !== undefined) this.assertRouteTarget(route.stageId, change.to);
    this.db
      .prepare("UPDATE routes SET name = ?, to_stage_id = ? WHERE id = ?")
      .run(
        change.name ?? route.name,
        change.to === undefined ? route.toStageId : change.to,
        id,
      );
  }

  /** Refuses a Route from `stageId` to itself or to a Stage that doesn't exist. */
  private assertRouteTarget(stageId: string, to: string | null): void {
    if (to === stageId) throw new RangeError("A Route goes to another Stage");
    if (to !== null && !this.stages().some((stage) => stage.id === to)) {
      throw new RangeError("There is no such Stage for the Route to go to");
    }
  }

  /** Puts a Stage's routes in this order. `ids` must name each of its routes exactly once. */
  reorderRoutes(stageId: string, ids: readonly string[]): void {
    const current = this.stage(stageId).routes.map((route) => route.id);
    assertSameIds(
      current,
      ids,
      "The order must name every Route of the Stage exactly once",
    );
    this.transaction(() => {
      const update = this.db.prepare("UPDATE routes SET position = ? WHERE id = ?");
      ids.forEach((id, position) => {
        update.run(position, id);
      });
    });
  }

  deleteRoute(id: string): void {
    this.route(id);
    this.db.prepare("DELETE FROM routes WHERE id = ?").run(id);
  }

  /** Refuses a Stage name another Stage has, ignoring case. */
  private assertStageNameFree(name: string, except?: string): void {
    const taken = this.stages().some(
      (s) => s.id !== except && s.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) throw new Conflict("Another Stage has that name");
  }

  // --- Ideas ---

  ideas(): Idea[] {
    const rows = this.db
      .prepare(`SELECT ${IDEA_COLUMNS} FROM ideas ORDER BY position`)
      .all() as Array<Record<string, string | number | null>>;
    return rows.map(toIdea);
  }

  idea(id: string): Idea {
    const row = this.db
      .prepare(`SELECT ${IDEA_COLUMNS} FROM ideas WHERE id = ?`)
      .get(id) as Record<string, string | number | null> | undefined;
    if (!row) throw new NotFound("No such Idea");
    return toIdea(row);
  }

  /** The Workspace's Idea whose Issue is #`number`, if one has it. */
  ideaOfIssue(workspaceId: string, number: number): Idea | undefined {
    const row = this.db
      .prepare(`SELECT ${IDEA_COLUMNS} FROM ideas WHERE workspace_id = ? AND issue = ?`)
      .get(workspaceId, `#${number}`) as
      | Record<string, string | number | null>
      | undefined;
    return row ? toIdea(row) : undefined;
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
    change: { title?: string; notes?: string; issue?: string },
  ): Idea {
    const next = { ...this.idea(id), ...change };
    // An Issue typed in by hand answers why there was none.
    if (change.issue) next.issueError = "";
    this.db
      .prepare(
        "UPDATE ideas SET title = ?, notes = ?, issue = ?, issue_error = ?, updated_at = ? WHERE id = ?",
      )
      .run(next.title, next.notes, next.issue, next.issueError, Date.now(), id);
    return this.idea(id);
  }

  /** Sets the Idea's Issue, or why it has none. */
  setIssue(id: string, outcome: IssueOutcome): void {
    this.idea(id);
    const [issue, issueError] =
      "issue" in outcome ? [outcome.issue, ""] : ["", outcome.error];
    this.db
      .prepare("UPDATE ideas SET issue = ?, issue_error = ?, updated_at = ? WHERE id = ?")
      .run(issue, issueError, Date.now(), id);
  }

  /** The Idea's Issue as the board last read it, or undefined before the first read. */
  lastRead(id: string): IssueRead | undefined {
    const row = this.db
      .prepare(
        "SELECT read_title, read_body, read_stage, read_state FROM ideas WHERE id = ?",
      )
      .get(id) as Record<string, string | null> | undefined;
    if (!row) throw new NotFound("No such Idea");
    if (row.read_state === null || row.read_state === undefined) return undefined;
    return {
      title: row.read_title ?? "",
      body: row.read_body ?? "",
      stage: row.read_stage ?? "",
      state: row.read_state === "closed" ? "closed" : "open",
    };
  }

  /** Keeps the Idea's Issue as the board has just read it, or opened it. */
  setLastRead(id: string, read: IssueRead): void {
    this.idea(id);
    this.db
      .prepare(
        "UPDATE ideas SET read_title = ?, read_body = ?, read_stage = ?, read_state = ? WHERE id = ?",
      )
      .run(read.title, read.body, read.stage, read.state, id);
  }

  /**
   * Notes what the board just wrote to the Idea's Issue as read, so a sync doesn't take its
   * own write for a change on GitHub. Before the first read there is nothing to note.
   */
  noteWritten(id: string, written: Partial<IssueRead>): void {
    const last = this.lastRead(id);
    if (last) this.setLastRead(id, { ...last, ...written });
  }

  /**
   * What the board has of the Idea that its Issue hasn't got, as last read or written; undefined
   * while it has no Issue the board has read.
   */
  unsyncedDiff(id: string): IssueDiff | undefined {
    const last = this.lastRead(id);
    if (!last || this.idea(id).issue === "") return undefined;
    return issueDiff(this.boardIssueOf(id), last, this.idea(id).unknownStage !== "");
  }

  /** The Idea's Issue as the board has the Idea, to compare with what GitHub has. */
  boardIssueOf(id: string): IssueRead {
    const idea = this.idea(id);
    return boardIssue({
      title: idea.title,
      notes: idea.notes,
      stageName: idea.stageId ? this.stage(idea.stageId).name : null,
      done: idea.doneAt !== null,
    });
  }

  /** Notes board changes a sync didn't apply, each replacing any earlier one for its field. */
  addNotApplied(id: string, edits: NotApplied[]): void {
    if (edits.length === 0) return;
    const kept = this.idea(id).notApplied.filter(
      (old) => !edits.some((added) => added.field === old.field),
    );
    this.db
      .prepare("UPDATE ideas SET not_applied = ? WHERE id = ?")
      .run(JSON.stringify([...kept, ...edits]), id);
  }

  /** Keeps the Idea's Tickets and how many of its children are done, as last read (#90, #91). */
  setSubIssues(id: string, read: { tickets: Ticket[]; children: ChildCount }): void {
    this.idea(id);
    this.db
      .prepare("UPDATE ideas SET tickets = ?, children = ? WHERE id = ?")
      .run(JSON.stringify(read.tickets), JSON.stringify(read.children), id);
  }

  /** Keeps the pull request that closes the Idea's Issue, or that none does, as last read (ticket 456). */
  setPullRequest(id: string, pull: PullRequest | null): void {
    this.idea(id);
    this.db
      .prepare("UPDATE ideas SET pull_request = ? WHERE id = ?")
      .run(pull === null ? null : JSON.stringify(pull), id);
  }

  /** Names the Idea's own worktree, at its first Session (ticket 655). */
  setWorktree(id: string, name: string): void {
    this.idea(id);
    this.db.prepare("UPDATE ideas SET worktree = ? WHERE id = ?").run(name, id);
  }

  /**
   * Adds a child Idea under `parentId` at the start of `flowId` (#91), and counts it on the
   * parent; a read of the parent's sub-issues keeps counting it while it goes under (#159).
   */
  addChild(parentId: string, title: string, flowId: string): Idea {
    // Each step checks before it writes, and a Move keeps its own transaction, so a refusal
    // (no such parent, a Flow with no Stages) comes before anything is written.
    const parent = this.idea(parentId);
    const start = this.flowStart(flowId);
    const child = this.createIdea(parent.workspaceId, title, "");
    this.moveIdea(child.id, start, flowId);
    this.setChildOf(child.id, parentId, []);
    this.setSubIssues(parentId, {
      tickets: parent.tickets,
      children: { ...parent.children, total: parent.children.total + 1 },
    });
    return this.idea(child.id);
  }

  /** Why the child's Issue isn't under its parent's on GitHub yet, or "" once it is (#91). */
  setLinkError(id: string, error: string): void {
    this.idea(id);
    this.db.prepare("UPDATE ideas SET link_error = ? WHERE id = ?").run(error, id);
  }

  /** Makes the Idea a child of `parentId`, waiting on the open issues that block it (#91). */
  setChildOf(id: string, parentId: string | null, waitingOn: IssueSummary[]): void {
    this.idea(id);
    this.db
      .prepare("UPDATE ideas SET parent_id = ?, waiting_on = ? WHERE id = ?")
      .run(parentId, JSON.stringify(waitingOn), id);
  }

  /**
   * Clears the Idea's notes about board changes that weren't applied: all of them, or only
   * `field`'s, as a Use mine settles its own (ticket 363).
   */
  clearNotApplied(id: string, field?: NotApplied["field"]): void {
    const { notApplied } = this.idea(id);
    const kept =
      field === undefined ? [] : notApplied.filter((edit) => edit.field !== field);
    this.db
      .prepare("UPDATE ideas SET not_applied = ? WHERE id = ?")
      .run(JSON.stringify(kept), id);
  }

  /** Flags a `stage:` label on the Idea's Issue that names no Stage, or clears it with "". */
  setUnknownStage(id: string, label: string): void {
    this.idea(id);
    this.db.prepare("UPDATE ideas SET unknown_stage = ? WHERE id = ?").run(label, id);
  }

  /**
   * Makes an Idea Done because its Issue was closed on GitHub, from a Stage or the Idea queue,
   * noting in its History when it was closed as not planned.
   */
  closeIdea(id: string, notPlanned: boolean): Idea {
    return this.finishAlong(id, "", { notPlanned });
  }

  /**
   * Moves an Idea to a Stage, or back to the Idea queue with null, and records the Move in
   * its History. The Idea stays on its Flow while the Flow goes through the Stage, else joins
   * the first Flow that does; `flowId` names the Flow instead, which must go through it. A
   * Move to where the Idea already is records nothing, though it may change the Flow.
   */
  moveIdea(id: string, to: string | null, flowId?: string): Idea {
    return this.moveAlong(id, to, "", flowId);
  }

  /** Finishes an Idea at any Stage: it leaves the Pipeline and is Done. */
  finishIdea(id: string): Idea {
    return this.finishAlong(id, "");
  }

  /**
   * Moves an Idea along a route of its Stage, to the route's Stage or to Done, recording the
   * route's name. A route of another Stage is refused.
   */
  takeRoute(ideaId: string, routeId: string): Idea {
    const idea = this.idea(ideaId);
    const route = this.route(routeId);
    if (idea.stageId !== route.stageId) {
      throw new Conflict("That Route doesn't start at the Idea's Stage");
    }
    return route.toStageId === null
      ? this.finishAlong(ideaId, route.name)
      : this.moveAlong(ideaId, route.toStageId, route.name);
  }

  private moveAlong(
    id: string,
    to: string | null,
    routeName: string,
    flowId?: string,
  ): Idea {
    const idea = this.idea(id);
    if (to !== null) this.stage(to);
    if (flowId !== undefined) {
      const named = this.flow(flowId);
      if (to === null || !named.stageIds.includes(to)) {
        throw new Conflict(`${named.name} doesn't go through that Stage`);
      }
    }
    const flow = to === null ? null : (flowId ?? this.flowFor(to, idea.flowId));
    const wasDone = idea.doneAt !== null;
    const now = Date.now();
    if (!wasDone && idea.stageId === to) {
      if (flow === idea.flowId) return idea;
      this.db
        .prepare("UPDATE ideas SET flow_id = ?, updated_at = ? WHERE id = ?")
        .run(flow, now, id);
      return this.idea(id);
    }
    this.transaction(() => {
      this.db
        .prepare(
          "UPDATE ideas SET stage_id = ?, flow_id = ?, done_at = NULL, unknown_stage = '', updated_at = ? WHERE id = ?",
        )
        .run(to, flow, now, id);
      this.recordMove(id, { from: idea.stageId, to, fromDone: wasDone, routeName }, now);
    });
    return this.idea(id);
  }

  /**
   * Finishes the Idea, recording `routeName`. `closedOnGitHub` is set when its Issue was closed:
   * then an Idea in the Idea queue finishes too, and one already Done is left as it is.
   */
  private finishAlong(
    id: string,
    routeName: string,
    closedOnGitHub?: { notPlanned: boolean },
  ): Idea {
    const idea = this.idea(id);
    if (closedOnGitHub && idea.doneAt !== null) return idea;
    if (idea.stageId === null && !closedOnGitHub) {
      throw new Conflict("Only an Idea in the Pipeline can be finished");
    }
    const now = Date.now();
    this.transaction(() => {
      this.db
        .prepare(
          "UPDATE ideas SET stage_id = NULL, done_at = ?, unknown_stage = '', updated_at = ? WHERE id = ?",
        )
        .run(now, now, id);
      this.recordMove(
        id,
        {
          from: idea.stageId,
          to: null,
          toDone: true,
          routeName,
          notPlanned: closedOnGitHub?.notPlanned ?? false,
        },
        now,
      );
    });
    return this.idea(id);
  }

  private recordMove(
    ideaId: string,
    move: {
      from: string | null;
      to: string | null;
      fromDone?: boolean;
      toDone?: boolean;
      routeName: string;
      notPlanned?: boolean;
    },
    at: number,
  ): void {
    this.db
      .prepare(
        `INSERT INTO moves (${MOVE_COLUMNS}) VALUES (${placeholders(MOVE_COLUMNS)})`,
      )
      .run(
        randomUUID(),
        ideaId,
        move.from,
        move.to,
        at,
        move.fromDone ? 1 : 0,
        move.toDone ? 1 : 0,
        move.routeName,
        move.notPlanned ? 1 : 0,
      );
  }

  /** Every Move, oldest first. */
  moves(): Move[] {
    const rows = this.db
      .prepare(`SELECT ${MOVE_COLUMNS} FROM moves ORDER BY created_at, rowid`)
      .all() as Array<Record<string, string | number | null>>;
    return rows.map(toMove);
  }

  deleteIdea(id: string): void {
    this.idea(id);
    this.db
      .prepare("UPDATE ideas SET parent_id = NULL, waiting_on = '[]' WHERE parent_id = ?")
      .run(id);
    this.db.prepare("DELETE FROM ideas WHERE id = ?").run(id);
  }

  // --- Retired Issues ---

  /** Keeps the Issue of a deleted Idea in the Workspace until `forgetRetiredIssue` (ticket 332). */
  retireIssue(workspaceId: string, issue: IssueRef): void {
    this.db
      .prepare(
        "INSERT OR IGNORE INTO retired_issues (workspace_id, folder, number) VALUES (?, ?, ?)",
      )
      .run(workspaceId, issue.folder, issue.number);
  }

  /** The Workspace's Issues of deleted Ideas that GitHub hasn't closed yet. */
  retiredIssues(workspaceId: string): IssueRef[] {
    return this.db
      .prepare("SELECT folder, number FROM retired_issues WHERE workspace_id = ?")
      .all(workspaceId) as unknown as IssueRef[];
  }

  forgetRetiredIssue(issue: IssueRef): void {
    this.db
      .prepare("DELETE FROM retired_issues WHERE folder = ? AND number = ?")
      .run(issue.folder, issue.number);
  }

  // --- Sessions ---

  sessions(): SessionRow[] {
    const rows = this.db
      .prepare(`SELECT ${SESSION_COLUMNS} FROM sessions ORDER BY created_at`)
      .all() as Array<Record<string, string | number | null>>;
    return rows.map(toSession);
  }

  session(id: string): SessionRow {
    const row = this.db
      .prepare(`SELECT ${SESSION_COLUMNS} FROM sessions WHERE id = ?`)
      .get(id) as Record<string, string | number | null> | undefined;
    if (!row) throw new NotFound("No such Session");
    return toSession(row);
  }

  /** Whether a Session of `conversationId` was opened or carried on at Stage `stageId`. */
  conversationWasAt(conversationId: string, stageId: string): boolean {
    return (
      this.db
        .prepare(
          `SELECT 1 FROM session_opens WHERE conversation_id = ? AND stage_id = ? LIMIT 1`,
        )
        .get(conversationId, stageId) !== undefined
    );
  }

  /** The conversation Session `id` is in now, or undefined when there is no such Session. */
  conversationOf(id: string): string | undefined {
    const row = this.db
      .prepare("SELECT conversation_id FROM sessions WHERE id = ?")
      .get(id) as { conversation_id: string } | undefined;
    return row?.conversation_id;
  }

  /**
   * Follows Session `id` onto the conversation its Claude Code reported, as after `/clear` or
   * `/resume`, so carrying it on carries on that one; the ones before it are kept (ADR 0026).
   */
  followConversation(id: string, conversationId: string): void {
    this.transaction(() => {
      this.db
        .prepare("UPDATE sessions SET conversation_id = ? WHERE id = ?")
        .run(conversationId, id);
      this.noteConversation(id, conversationId);
    });
  }

  /**
   * Marks Session `id` closed on purpose, by the Owner or by k-factory (#149). False when it
   * was closed already, so only one caller closes it.
   */
  closeSession(id: string): boolean {
    const { changes } = this.db
      .prepare("UPDATE sessions SET closed_at = ? WHERE id = ? AND closed_at IS NULL")
      .run(Date.now(), id);
    return changes > 0;
  }

  /** Undoes closeSession, for a Carry on whose new Session did not start (#149). */
  reopenSession(id: string): void {
    this.db.prepare("UPDATE sessions SET closed_at = NULL WHERE id = ?").run(id);
  }

  /** Stores a Prompt still to be typed into Session `sessionId` (#151). Returns its id. */
  owePrompt(sessionId: string, text: string): number {
    const { lastInsertRowid } = this.db
      .prepare("INSERT INTO owed_prompts (session_id, text) VALUES (?, ?)")
      .run(sessionId, text);
    return Number(lastInsertRowid);
  }

  /**
   * Stores a `/compact` still to be sent into Session `sessionId` before the Prompts owed after
   * it (ticket 658). Returns its id.
   */
  oweCompaction(sessionId: string, text: string): number {
    const { lastInsertRowid } = this.db
      .prepare("INSERT INTO owed_prompts (session_id, text, compact) VALUES (?, ?, 1)")
      .run(sessionId, text);
    return Number(lastInsertRowid);
  }

  /** Notes that owed `/compact` `id` was sent when its pane had counted `compactions`. */
  compactionSent(id: number, compactions: number): void {
    this.db
      .prepare("UPDATE owed_prompts SET sent_at_compactions = ? WHERE id = ?")
      .run(compactions, id);
  }

  /** Forgets owed Prompt `id`: typed, or its Session stopped first. */
  forgetOwedPrompt(id: number): void {
    this.db.prepare("DELETE FROM owed_prompts WHERE id = ?").run(id);
  }

  /** Forgets every Prompt owed to Session `sessionId`. */
  forgetOwedPrompts(sessionId: string): void {
    this.db.prepare("DELETE FROM owed_prompts WHERE session_id = ?").run(sessionId);
  }

  /** Every Prompt still owed, oldest first. */
  owedPrompts(): OwedPrompt[] {
    const rows = this.db
      .prepare(
        "SELECT id, session_id AS sessionId, text, compact, sent_at_compactions AS sentAt FROM owed_prompts ORDER BY id",
      )
      .all() as unknown as (Omit<OwedPrompt, "compaction"> & {
      compact: number;
      sentAt: number | null;
    })[];
    return rows.map(({ compact, sentAt, ...owed }) => ({
      ...owed,
      compaction: compact ? { sentAt } : null,
    }));
  }

  /** Records that Session `id`'s resume found no conversation, so a new one started (#150). */
  markConversationNotFound(id: string): void {
    this.db
      .prepare(
        "UPDATE sessions SET conversation_not_found_at = ? WHERE id = ? AND conversation_not_found_at IS NULL",
      )
      .run(Date.now(), id);
  }

  /** The ids of every Session whose resume found no conversation (#150). */
  conversationsNotFound(): ReadonlySet<string> {
    const rows = this.db
      .prepare("SELECT id FROM sessions WHERE conversation_not_found_at IS NOT NULL")
      .all() as Array<{ id: string }>;
    return new Set(rows.map((row) => row.id));
  }

  /**
   * Records that Session `id` was carried on at `at` from its stop on the rate limit at `stop`
   * (ticket 656), so that stop is answered once.
   */
  answerLimit(id: string, stop: number, at: number): void {
    this.db
      .prepare(
        "UPDATE sessions SET limit_answered = ?, limit_carried_on_at = ? WHERE id = ?",
      )
      .run(stop, at, id);
  }

  /** Each Session carried on after the plan's limit: the stop it answered, and when. */
  limitsAnswered(): ReadonlyMap<string, { stop: number; at: number }> {
    const rows = this.db
      .prepare(
        "SELECT id, limit_answered AS stop, limit_carried_on_at AS at FROM sessions WHERE limit_answered IS NOT NULL",
      )
      .all() as Array<{ id: string; stop: number; at: number }>;
    return new Map(rows.map(({ id, stop, at }) => [id, { stop, at }]));
  }

  /** The Host's own settings (ticket 656). */
  settings(): HostSettings {
    const row = this.db
      .prepare("SELECT carry_on_after_limit FROM host_settings WHERE id = 1")
      .get() as { carry_on_after_limit: number };
    return { carryOnAfterLimit: row.carry_on_after_limit === 1 };
  }

  setSettings(settings: HostSettings): void {
    this.db
      .prepare("UPDATE host_settings SET carry_on_after_limit = ? WHERE id = 1")
      .run(settings.carryOnAfterLimit ? 1 : 0);
  }

  /** The ids of every Session closed on purpose (#149). */
  closedSessions(): ReadonlySet<string> {
    const rows = this.db
      .prepare("SELECT id FROM sessions WHERE closed_at IS NOT NULL")
      .all() as Array<{ id: string }>;
    return new Set(rows.map((row) => row.id));
  }

  /** Every conversation Session `id` has been in, oldest first (ADR 0026). */
  conversationsOf(id: string): string[] {
    const rows = this.db
      .prepare(
        "SELECT conversation_id FROM session_conversations WHERE session_id = ? ORDER BY seen_at, rowid",
      )
      .all(id) as Array<{ conversation_id: string }>;
    return rows.map((row) => row.conversation_id);
  }

  /** Keeps the transcript file Session `id`'s hook reported for `conversationId` (#152). */
  noteTranscript(id: string, conversationId: string, transcript: string): void {
    this.transaction(() => {
      this.noteConversation(id, conversationId);
      this.db
        .prepare(
          // Every poll reports it again: write only when it changed.
          "UPDATE session_conversations SET transcript = ? WHERE session_id = ? AND conversation_id = ? AND transcript <> ?",
        )
        .run(transcript, id, conversationId, transcript);
    });
  }

  /**
   * Every conversation the Idea's Sessions had, newest first, each once: a conversation
   * resumed in a later Session is listed as there, with any transcript a Session reported.
   */
  conversationsOfIdea(ideaId: string): ConversationRow[] {
    this.idea(ideaId);
    const rows = this.db
      .prepare(
        `SELECT c.conversation_id, c.session_id, c.seen_at, c.transcript, s.model, s.effort, s.advisor,
                (SELECT name FROM stages WHERE stages.id = s.stage_id) AS stage_name
           FROM session_conversations c JOIN sessions s ON s.id = c.session_id
          WHERE s.idea_id = ?
          ORDER BY c.seen_at DESC, c.rowid DESC`,
      )
      .all(ideaId) as Array<{
      conversation_id: string;
      session_id: string;
      seen_at: number;
      transcript: string;
      model: string;
      effort: string;
      advisor: string;
      stage_name: string | null;
    }>;
    const byConversation = new Map<string, ConversationRow>();
    for (const row of rows) {
      const seen = byConversation.get(row.conversation_id);
      if (seen) {
        if (seen.transcript === "") seen.transcript = row.transcript;
        continue;
      }
      byConversation.set(row.conversation_id, {
        conversationId: row.conversation_id,
        sessionId: row.session_id,
        seenAt: row.seen_at,
        transcript: row.transcript,
        launch: launchFromRow(row),
        stage: row.stage_name ?? "",
      });
    }
    return [...byConversation.values()];
  }

  private noteConversation(id: string, conversationId: string): void {
    this.db
      .prepare(
        "INSERT OR IGNORE INTO session_conversations (session_id, conversation_id, seen_at) VALUES (?, ?, ?)",
      )
      .run(id, conversationId, Date.now());
  }

  addSession(session: NewSessionRow): SessionRow {
    const createdAt = Date.now();
    const owner =
      "workspaceId" in session
        ? { ideaId: null, stageId: null, workspaceId: session.workspaceId }
        : { ideaId: session.ideaId, stageId: session.stageId, workspaceId: null };
    const ticket = "ticket" in session ? (session.ticket ?? null) : null;
    this.db
      .prepare(
        `INSERT INTO sessions (${SESSION_COLUMNS}) VALUES (${placeholders(SESSION_COLUMNS)})`,
      )
      .run(
        session.id,
        owner.ideaId,
        owner.stageId,
        owner.workspaceId,
        session.conversationId,
        session.launch.model,
        session.launch.effort,
        session.launch.advisor,
        createdAt,
        ticket,
      );
    this.noteConversation(session.id, session.conversationId);
    return {
      id: session.id,
      ...owner,
      conversationId: session.conversationId,
      launch: session.launch,
      createdAt,
      ticket,
    };
  }

  /**
   * Records that a Session was opened for an Idea at a Stage, or carried on there, in
   * conversation `conversationId`.
   */
  addSessionOpen(
    open: Omit<SessionOpen, "id" | "createdAt">,
    conversationId: string,
  ): void {
    this.db
      .prepare(
        `INSERT INTO session_opens (${SESSION_OPEN_COLUMNS}) VALUES (${placeholders(SESSION_OPEN_COLUMNS)})`,
      )
      .run(
        randomUUID(),
        open.ideaId,
        open.sessionId,
        open.stageId,
        open.carriedOn ? 1 : 0,
        Date.now(),
        conversationId,
      );
  }

  /**
   * Keeps `reading` as the plan's usage unless the one kept is newer (ticket 166): the limits
   * are the account's, so the newest reading from any Session stands. Readings carry whole
   * seconds, so one from the same second replaces the kept one; readings are recorded oldest
   * first.
   */
  recordPlanReading(reading: PlanReading): void {
    this.db
      .prepare(
        `UPDATE plan_usage SET five_hour_percent = ?, five_hour_resets_at = ?,
          seven_day_percent = ?, seven_day_resets_at = ?, read_at = ?
         WHERE id = 1 AND (read_at IS NULL OR read_at <= ?)`,
      )
      .run(
        reading.fiveHour?.usedPercentage ?? null,
        reading.fiveHour?.resetsAt ?? null,
        reading.sevenDay?.usedPercentage ?? null,
        reading.sevenDay?.resetsAt ?? null,
        reading.readAt,
        reading.readAt,
      );
  }

  /**
   * Notes a Session's stop on the rate limit at `at`, when it is newer than the last one: the
   * plan is limited until the fullest window in the reading kept then resets, or, with no
   * window to go by, until a newer reading comes.
   */
  recordRateLimitStop(at: number): void {
    const kept = this.planRow();
    if (kept.limited_at !== null && kept.limited_at >= at) return;
    const windows = [windowOfRow(kept, "five_hour"), windowOfRow(kept, "seven_day")]
      .filter((window): window is UsageWindow => window !== null && window.resetsAt > at)
      .sort((a, b) => b.usedPercentage - a.usedPercentage || b.resetsAt - a.resetsAt);
    this.db
      .prepare("UPDATE plan_usage SET limited_at = ?, limited_until = ? WHERE id = 1")
      .run(at, windows[0]?.resetsAt ?? null);
  }

  /** The newest stop on the rate limit and the reset it waits for; null before any. */
  planLimit(): PlanLimit | null {
    const row = this.planRow();
    return row.limited_at === null
      ? null
      : { at: row.limited_at, until: row.limited_until };
  }

  /** The plan's usage as of `now` (ticket 166), by the rule the app redraws by. */
  planUsage(now: number): PlanUsage {
    const row = this.planRow();
    return planAt(
      {
        fiveHour: windowOfRow(row, "five_hour"),
        sevenDay: windowOfRow(row, "seven_day"),
        readAt: row.read_at,
        limited: limitOfRow(row),
      },
      now,
    );
  }

  private planRow(): PlanRow {
    return this.db
      .prepare("SELECT * FROM plan_usage WHERE id = 1")
      .get() as unknown as PlanRow;
  }

  /** Every Session open, oldest first. */
  sessionOpens(): SessionOpen[] {
    const rows = this.db
      .prepare(
        `SELECT ${SESSION_OPEN_COLUMNS} FROM session_opens ORDER BY created_at, rowid`,
      )
      .all() as Array<Record<string, string | number>>;
    return rows.map(toSessionOpen);
  }
}

/** The plan's one row (ticket 166). */
interface PlanRow {
  five_hour_percent: number | null;
  five_hour_resets_at: number | null;
  seven_day_percent: number | null;
  seven_day_resets_at: number | null;
  read_at: number | null;
  limited_at: number | null;
  limited_until: number | null;
}

function windowOfRow(row: PlanRow, name: "five_hour" | "seven_day"): UsageWindow | null {
  const usedPercentage = row[`${name}_percent`];
  const resetsAt = row[`${name}_resets_at`];
  return usedPercentage === null || resetsAt === null
    ? null
    : { usedPercentage, resetsAt };
}

/**
 * The limit a stop on the rate limit left: until its reset; with no reset known, until a
 * reading taken after the stop. Whether a known reset has passed is `planAt`'s to say.
 */
function limitOfRow(row: PlanRow): PlanUsage["limited"] {
  if (row.limited_at === null) return null;
  if (row.limited_until !== null) return { until: row.limited_until };
  return row.read_at !== null && row.read_at > row.limited_at ? null : { until: null };
}

/** Every column, so the upgrades before migration 14 can read a Stage without return_prompt. */
const STAGE_COLUMNS = "*";
const IDEA_COLUMNS =
  "id, workspace_id, title, notes, issue, issue_error, stage_id, done_at, flow_id, unknown_stage, updated_at, read_title, read_body, read_stage, read_state, not_applied, tickets, parent_id, children, waiting_on, link_error, pull_request, worktree, (SELECT name FROM stages WHERE stages.id = ideas.stage_id) AS stage_name";
const MOVE_COLUMNS =
  "id, idea_id, from_stage_id, to_stage_id, created_at, from_done, to_done, route_name, not_planned";
const ROUTE_COLUMNS = "id, stage_id, name, to_stage_id";
const SESSION_OPEN_COLUMNS =
  "id, idea_id, session_id, stage_id, carried_on, created_at, conversation_id";
const SESSION_COLUMNS =
  "id, idea_id, stage_id, workspace_id, conversation_id, model, effort, advisor, created_at, ticket";

/** One `?` for each column in `columns`. */
function placeholders(columns: string): string {
  return columns
    .split(",")
    .map(() => "?")
    .join(", ");
}

/** A row's model, effort and advisor columns, as the Launch options they hold. */
function launchFromRow(row: Record<string, unknown>): LaunchOptions {
  return {
    model: row.model as LaunchOptions["model"],
    effort: row.effort as LaunchOptions["effort"],
    advisor: row.advisor as LaunchOptions["advisor"],
  };
}

/** Throws `message` unless `ids` names each of `current` exactly once. */
function assertSameIds(
  current: readonly string[],
  ids: readonly string[],
  message: string,
) {
  const known = new Set(current);
  const named = new Set(ids);
  if (
    named.size !== ids.length ||
    named.size !== known.size ||
    ids.some((id) => !known.has(id))
  ) {
    throw new RangeError(message);
  }
}

function toStage(row: Record<string, string>, routes: readonly RouteRow[]): Stage {
  return {
    id: row.id as string,
    name: row.name as string,
    prompt: row.prompt as string,
    // Missing in the upgrades that run before migration 14 adds it.
    returnPrompt: (row.return_prompt as string | undefined) ?? "",
    policy: row.policy as SessionPolicy,
    launch: launchFromRow(row),
    routes: routes.map(({ id, name, toStageId }) => ({ id, name, toStageId })),
  };
}

function toRouteRow(row: Record<string, string | null>): RouteRow {
  return {
    id: row.id as string,
    stageId: row.stage_id as string,
    name: row.name as string,
    toStageId: row.to_stage_id ?? null,
  };
}

function toIdea(row: Record<string, string | number | null>): Idea {
  return {
    id: row.id as string,
    workspaceId: row.workspace_id as string,
    title: row.title as string,
    notes: row.notes as string,
    issue: row.issue as string,
    issueError: row.issue_error as string,
    doneAt: (row.done_at as number | null) ?? null,
    stageId: (row.stage_id as string | null) ?? null,
    flowId: (row.flow_id as string | null) ?? null,
    unknownStage: row.unknown_stage as string,
    unsynced: unsynced(row),
    notApplied: JSON.parse(row.not_applied as string) as NotApplied[],
    tickets: JSON.parse(row.tickets as string) as Ticket[],
    parentId: (row.parent_id as string | null) ?? null,
    children: JSON.parse(row.children as string) as ChildCount,
    waitingOn: JSON.parse(row.waiting_on as string) as IssueSummary[],
    linkError: row.link_error as string,
    // A pull request read before checks were (ticket 657) has none until the next sync.
    pullRequest:
      row.pull_request === null
        ? null
        : {
            checks: null,
            ...(JSON.parse(row.pull_request as string) as Omit<PullRequest, "checks">),
          },
    worktree: (row.worktree as string | null) ?? "",
    // Finish may have removed the branch with the worktree, so a Done Idea names none.
    branch:
      row.worktree !== null && row.done_at === null
        ? worktreeBranch(row.worktree as string)
        : "",
    updatedAt: row.updated_at as number,
  };
}

/**
 * An Idea's Issue as the board has the Idea: its title, its notes as the body, its Stage's
 * label ("" in the Idea queue or Done) and closed once Done.
 */
export function boardIssue(idea: {
  title: string;
  notes: string;
  stageName: string | null;
  done: boolean;
}): IssueRead {
  return {
    title: idea.title,
    body: idea.notes,
    stage: idea.stageName === null ? "" : stageLabel(idea.stageName).name,
    state: idea.done ? "closed" : "open",
  };
}

/** Which parts of an Idea's Issue differ between two views of it (#89). */
export interface IssueDiff {
  title: boolean;
  body: boolean;
  /** Its Stage's label and whether it is open; a closed Issue's labels don't count. */
  place: boolean;
}

/**
 * How the board's view of an Issue differs from `other`, such as what the board last read or
 * wrote, or what GitHub has now. Done is a closed Issue, whatever labels it has, so a label on
 * a closed Issue is GitHub's to keep. With `placeLeftAlone`, while the Idea is flagged for
 * `stage:` labels the board doesn't follow, its place doesn't count.
 */
export function issueDiff(
  board: IssueRead,
  other: IssueRead,
  placeLeftAlone: boolean,
): IssueDiff {
  const place =
    board.state === "closed"
      ? other.state !== "closed"
      : other.state !== "open" || other.stage !== board.stage;
  return {
    title: board.title !== other.title,
    body: board.body !== other.body,
    place: !placeLeftAlone && place,
  };
}

/** Whether a diff has any part. */
export function differs(diff: IssueDiff): boolean {
  return diff.title || diff.body || diff.place;
}

/**
 * Whether the board has a change the Idea's Issue hasn't got: a part that differs from what
 * the board last read or wrote of it.
 */
function unsynced(row: Record<string, string | number | null>): boolean {
  if (row.issue === "" || row.read_state === null) return false;
  const board = boardIssue({
    title: row.title as string,
    notes: row.notes as string,
    stageName: (row.stage_name as string | null) ?? null,
    done: row.done_at !== null,
  });
  const last: IssueRead = {
    title: row.read_title as string,
    body: row.read_body as string,
    stage: row.read_stage as string,
    state: row.read_state === "closed" ? "closed" : "open",
  };
  return differs(issueDiff(board, last, row.unknown_stage !== ""));
}

function toMove(row: Record<string, string | number | null>): Move {
  return {
    id: row.id as string,
    ideaId: row.idea_id as string,
    fromStageId: (row.from_stage_id as string | null) ?? null,
    toStageId: (row.to_stage_id as string | null) ?? null,
    createdAt: row.created_at as number,
    fromDone: row.from_done === 1,
    toDone: row.to_done === 1,
    routeName: row.route_name as string,
    notPlanned: row.not_planned === 1,
  };
}

function toSession(row: Record<string, string | number | null>): SessionRow {
  return {
    id: row.id as string,
    ideaId: (row.idea_id as string | null) ?? null,
    stageId: (row.stage_id as string | null) ?? null,
    workspaceId: (row.workspace_id as string | null) ?? null,
    conversationId: row.conversation_id as string,
    launch: launchFromRow(row),
    createdAt: row.created_at as number,
    ticket: (row.ticket as number | null) ?? null,
  };
}

function toSessionOpen(row: Record<string, string | number>): SessionOpen {
  return {
    id: row.id as string,
    ideaId: row.idea_id as string,
    sessionId: row.session_id as string,
    stageId: row.stage_id as string,
    carriedOn: row.carried_on === 1,
    createdAt: row.created_at as number,
  };
}
