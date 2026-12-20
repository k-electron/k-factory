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
} from "../shared/launch-options.ts";
import {
  DEFAULT_FLOWS,
  DEFAULT_ROUTES,
  DEFAULT_STAGES,
  type FlowDefinition,
  type SessionPolicy,
  type StageDefinition,
} from "../shared/pipeline.ts";
import { planAt } from "../shared/plan.ts";
import type { PlanLimit } from "./carry-on-after-limit.ts";
import type { SeenTurn } from "./carry-on-after-stop.ts";
import type { IssueOutcome, IssueRef } from "./github.ts";
import { worktreeBranch } from "./idea-worktree.ts";
import type { PlanReading } from "./meters.ts";
import {
  boardIssue,
  type IssueDiff,
  type IssueRead,
  issueDiff,
  unsynced,
} from "./reconcile.ts";
import { inTransaction, migrate } from "./store-migrations.ts";

interface WorkspaceRow {
  id: string;
  name: string;
  folder: string;
}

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

/** What k-factory noted of a Session to carry it on after a stop (ADR 0068). */
export interface SessionWatch {
  seenRunning: boolean;
  seenTurn: SeenTurn | null;
  stopSeenAt: number | null;
  carriedOnFrom: string | null;
  carryOnTry: number;
  carriedOnByItselfAt: number | null;
  gaveUpAt: number | null;
}

/** A Session to record: an Idea's at a Stage, or a Workspace's. */
type NewSessionRow = Pick<SessionRow, "id" | "conversationId" | "launch"> &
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

export class NotFound extends Error {}
/** Refused, and nothing changed: the API answers 409. */
export class Refused extends Error {}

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
      migrate(this.db, dataDir, () => this.insertDefaultPipeline());
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  close(): void {
    this.db.close();
  }

  /** Writes the default Stages, their Routes and the Flows over them, as pipeline.ts defines them. */
  private insertDefaultPipeline(): void {
    const idOf = new Map(
      DEFAULT_STAGES.map((stage) => [stage.name, this.insertStage(stage)]),
    );
    const id = (name: string) => {
      const found = idOf.get(name);
      if (found === undefined) throw new Error(`No default Stage ${name}`);
      return found;
    };
    for (const [stage, routes] of DEFAULT_ROUTES) {
      for (const route of routes)
        this.insertRoute(id(stage), route.name, route.to === null ? null : id(route.to), {
          reason: route.reason,
          suggested: route.suggested === true,
        });
    }
    DEFAULT_FLOWS.forEach((flow, position) => {
      this.insertFlow(flow, flow.stages.map(id), position);
    });
  }

  /** Writes a Stage, as given, at the end of the Pipeline, and returns its id. No checks. */
  private insertStage(stage: StageDefinition): string {
    const id = randomUUID();
    const next = this.db
      .prepare("SELECT COALESCE(MAX(position) + 1, 0) AS p FROM stages")
      .get() as { p: number };
    this.db
      .prepare(
        "INSERT INTO stages (id, name, position, prompt, return_prompt, policy, model, effort, advisor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        id,
        stage.name,
        next.p,
        stage.prompt,
        stage.returnPrompt ?? "",
        stage.policy,
        stage.launch.model,
        stage.launch.effort,
        stage.launch.advisor,
      );
    return id;
  }

  private insertFlow(
    flow: FlowDefinition,
    stageIds: readonly string[],
    position: number,
  ): void {
    const id = randomUUID();
    this.db
      .prepare(
        "INSERT INTO flows (id, name, color, description, position) VALUES (?, ?, ?, ?, ?)",
      )
      .run(id, flow.name, flow.color, flow.description, position);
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

  /** Writes a route at the end of its Stage's routes, with no reason or mark unless given. No checks. */
  private insertRoute(
    stageId: string,
    name: string,
    to: string | null,
    { reason = "", suggested = false }: { reason?: string; suggested?: boolean } = {},
  ): Route {
    const id = randomUUID();
    const next = this.db
      .prepare(
        "SELECT COALESCE(MAX(position) + 1, 0) AS p FROM routes WHERE stage_id = ?",
      )
      .get(stageId) as { p: number };
    this.db
      .prepare(
        "INSERT INTO routes (id, stage_id, name, to_stage_id, position, reason, suggested) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run(id, stageId, name, to, next.p, reason, suggested ? 1 : 0);
    return this.route(id);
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
      throw new Refused("A Workspace for this folder already exists");
    if (taken) throw new Refused("That name is taken");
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
    if (taken) throw new Refused("That name is taken");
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
    inTransaction(this.db, () => {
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
    const rows = this.db.prepare(`SELECT * FROM stages ORDER BY position`).all() as Array<
      Record<string, string>
    >;
    const routes = this.routeRows();
    return rows.map((row) =>
      toStage(
        row,
        routes.filter((route) => route.stageId === row.id),
      ),
    );
  }

  stage(id: string): Stage {
    const row = this.db.prepare(`SELECT * FROM stages WHERE id = ?`).get(id) as
      | Record<string, string>
      | undefined;
    if (!row) throw new NotFound("No such Stage");
    return toStage(row, this.routeRows(id));
  }

  // --- Flows ---

  /** Every Flow in order, each with its Stages in order. */
  flows(): Flow[] {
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

  private flow(id: string): Flow {
    const found = this.flows().find((f) => f.id === id);
    if (!found) throw new NotFound("No such Flow");
    return found;
  }

  /** The Stage a Flow starts at, where picking the Flow puts an Idea. */
  flowStart(id: string): string {
    const flow = this.flow(id);
    const first = flow.stageIds[0];
    if (first === undefined) throw new Refused(`${flow.name} has no Stages`);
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
    if (change.returnPrompt !== undefined)
      this.db
        .prepare("UPDATE stages SET return_prompt = ? WHERE id = ?")
        .run(change.returnPrompt, id);
  }

  /** Puts the Stages in this order. `ids` must name every Stage exactly once. */
  reorderStages(ids: readonly string[]): void {
    const current = this.stages().map((s) => s.id);
    assertSameIds(current, ids, "The order must name every Stage exactly once");
    inTransaction(this.db, () => {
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
      throw new Refused(`${stage.name} holds ${names}. Move them first.`);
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

  /**
   * Renames a Route, changes where it goes, its reason or whether it is suggested; it keeps its
   * place among its Stage's Routes. Suggesting it unmarks its Stage's other, in the same write,
   * so a Stage never suggests two (ADR 0072).
   */
  updateRoute(id: string, change: RouteChange): void {
    const route = this.route(id);
    if (change.to !== undefined) this.assertRouteTarget(route.stageId, change.to);
    const suggested = change.suggested ?? route.suggested;
    inTransaction(this.db, () => {
      if (suggested && !route.suggested) {
        this.db
          .prepare("UPDATE routes SET suggested = 0 WHERE stage_id = ?")
          .run(route.stageId);
      }
      this.db
        .prepare(
          "UPDATE routes SET name = ?, to_stage_id = ?, reason = ?, suggested = ? WHERE id = ?",
        )
        .run(
          change.name ?? route.name,
          change.to === undefined ? route.toStageId : change.to,
          change.reason ?? route.reason,
          suggested ? 1 : 0,
          id,
        );
    });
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
    inTransaction(this.db, () => {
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
    if (taken) throw new Refused("Another Stage has that name");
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
      throw new Refused("That Route doesn't start at the Idea's Stage");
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
        throw new Refused(`${named.name} doesn't go through that Stage`);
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
    inTransaction(this.db, () => {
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
      throw new Refused("Only an Idea in the Pipeline can be finished");
    }
    const now = Date.now();
    inTransaction(this.db, () => {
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
    inTransaction(this.db, () => {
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
      .prepare(
        "SELECT carry_on_after_limit, carry_on_after_stop FROM host_settings WHERE id = 1",
      )
      .get() as { carry_on_after_limit: number; carry_on_after_stop: number };
    return {
      carryOnAfterLimit: row.carry_on_after_limit === 1,
      carryOnAfterStop: row.carry_on_after_stop === 1,
    };
  }

  /** Changes the settings given, keeping the others. */
  setSettings(settings: Partial<HostSettings>): void {
    const next = { ...this.settings(), ...settings };
    this.db
      .prepare(
        "UPDATE host_settings SET carry_on_after_limit = ?, carry_on_after_stop = ? WHERE id = 1",
      )
      .run(next.carryOnAfterLimit ? 1 : 0, next.carryOnAfterStop ? 1 : 0);
  }

  /** What k-factory noted of each Session to carry it on after a stop (ADR 0068). */
  sessionWatches(): ReadonlyMap<string, SessionWatch> {
    const rows = this.db
      .prepare(
        `SELECT id, seen_running AS seenRunning, seen_turn AS seenTurn, stop_seen_at AS stopSeenAt,
          carried_on_from AS carriedOnFrom, carry_on_try AS carryOnTry,
          carried_on_by_itself_at AS carriedOnByItselfAt,
          gave_up_carrying_on_at AS gaveUpAt
        FROM sessions`,
      )
      .all() as unknown as Array<
      Omit<SessionWatch, "seenRunning"> & { id: string; seenRunning: number }
    >;
    return new Map(
      rows.map(({ id, seenRunning, ...watch }) => [
        id,
        { ...watch, seenRunning: seenRunning === 1 },
      ]),
    );
  }

  /** Notes Session `id` seen running at `turn`, which clears any stop seen before. */
  noteRunning(id: string, turn: SeenTurn | null): void {
    this.db
      .prepare(
        "UPDATE sessions SET seen_running = 1, seen_turn = ?, stop_seen_at = NULL, gave_up_carrying_on_at = NULL WHERE id = ?",
      )
      .run(turn, id);
  }

  /** Notes when Session `id`, seen running before, was first seen stopped. */
  noteStopSeen(id: string, at: number): void {
    this.db.prepare("UPDATE sessions SET stop_seen_at = ? WHERE id = ?").run(at, id);
  }

  /** Answers Session `id`'s stop: it no longer counts as seen running, so it is answered once. */
  answerStop(id: string): void {
    this.db.prepare("UPDATE sessions SET seen_running = 0 WHERE id = ?").run(id);
  }

  /** Answers Session `id`'s stop by giving up carrying it on, at `at`. */
  giveUpCarryingOn(id: string, at: number): void {
    this.db
      .prepare(
        "UPDATE sessions SET seen_running = 0, gave_up_carrying_on_at = ? WHERE id = ?",
      )
      .run(at, id);
  }

  /**
   * Records that Session `id` carried Session `from` on by itself at `at`, as try `attempt`. k-factory
   * started it, so it counts as seen running: a crash before the next read is still carried on.
   */
  noteCarriedOnByItself(id: string, from: string, attempt: number, at: number): void {
    this.db
      .prepare(
        "UPDATE sessions SET carried_on_from = ?, carry_on_try = ?, carried_on_by_itself_at = ?, seen_running = 1 WHERE id = ?",
      )
      .run(from, attempt, at, id);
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
    inTransaction(this.db, () => {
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

const IDEA_COLUMNS =
  "id, workspace_id, title, notes, issue, issue_error, stage_id, done_at, flow_id, unknown_stage, updated_at, read_title, read_body, read_stage, read_state, not_applied, tickets, parent_id, children, waiting_on, link_error, pull_request, worktree, (SELECT name FROM stages WHERE stages.id = ideas.stage_id) AS stage_name";
const MOVE_COLUMNS =
  "id, idea_id, from_stage_id, to_stage_id, created_at, from_done, to_done, route_name, not_planned";
const ROUTE_COLUMNS = "id, stage_id, name, to_stage_id, reason, suggested";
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
    returnPrompt: row.return_prompt as string,
    policy: row.policy as SessionPolicy,
    launch: launchFromRow(row),
    routes: routes.map(({ id, name, toStageId, reason, suggested }) => ({
      id,
      name,
      toStageId,
      reason,
      suggested,
    })),
  };
}

function toRouteRow(row: Record<string, string | number | null>): RouteRow {
  return {
    id: row.id as string,
    stageId: row.stage_id as string,
    name: row.name as string,
    toStageId: (row.to_stage_id as string | null) ?? null,
    reason: row.reason as string,
    suggested: row.suggested === 1,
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
