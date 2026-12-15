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
import {
  AI_DLC_ROUTES,
  AI_DLC_STAGES,
  DEFAULT_STAGES,
  FIRST_ROUTES,
  FIRST_STAGES,
  MATT_FLOWS_ROUTES,
  MATT_FLOWS_STAGES,
  type RouteDefinition,
  type StageDefinition,
} from "../src/shared/pipeline.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kf-store-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** What undoes each migration's schema, by its index, to stand in for an older install. */
const UNDO_MIGRATION: Record<number, string> = {
  2: "DROP TABLE session_opens;",
  3: "ALTER TABLE ideas DROP COLUMN issue_error;",
  4: `ALTER TABLE ideas DROP COLUMN done_at;
      ALTER TABLE moves DROP COLUMN from_done;
      ALTER TABLE moves DROP COLUMN to_done;`,
  5: `DROP TABLE routes;
      ALTER TABLE moves DROP COLUMN route_name;`,
  // Data only: firstPipeline() puts the Stages back as the first install had them.
  6: "",
  // aiDlcPipeline() puts the Stages back as the AI-DLC upgrade left them.
  7: `DROP TABLE flow_stages;
      DROP TABLE flows;
      ALTER TABLE ideas DROP COLUMN flow_id;`,
  8: `ALTER TABLE ideas DROP COLUMN read_title;
      ALTER TABLE ideas DROP COLUMN read_body;
      ALTER TABLE ideas DROP COLUMN read_stage;
      ALTER TABLE ideas DROP COLUMN read_state;
      ALTER TABLE ideas DROP COLUMN unknown_stage;
      ALTER TABLE moves DROP COLUMN not_planned;
      ALTER TABLE workspaces DROP COLUMN synced_at;
      ALTER TABLE workspaces DROP COLUMN sync_error;
      ALTER TABLE workspaces DROP COLUMN local_only;`,
  9: "ALTER TABLE ideas DROP COLUMN not_applied;",
  10: "ALTER TABLE ideas DROP COLUMN tickets;",
  11: `ALTER TABLE ideas DROP COLUMN parent_id;
      ALTER TABLE ideas DROP COLUMN children;
      ALTER TABLE ideas DROP COLUMN waiting_on;`,
  12: "ALTER TABLE ideas DROP COLUMN link_error;",
  // Data: mattFlowsPipeline() puts the Stages and Routes back; this puts the Flows back as
  // #99 drew them, without Small and with Triage through Build.
  13: `DELETE FROM flows WHERE name = 'Small';
      UPDATE flows SET position = (SELECT COUNT(*) FROM flows AS f WHERE f.position < flows.position);
      DELETE FROM flow_stages WHERE flow_id = (SELECT id FROM flows WHERE name = 'Triage');
      INSERT INTO flow_stages (flow_id, stage_id, position)
        SELECT (SELECT id FROM flows WHERE name = 'Triage'), id,
          CASE name WHEN 'Triage' THEN 0 WHEN 'Build' THEN 1 WHEN 'Review' THEN 2 ELSE 3 END
        FROM stages WHERE name IN ('Triage', 'Build', 'Review', 'Retro');`,
  14: "ALTER TABLE stages DROP COLUMN return_prompt;",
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
};

/** Puts the Pipeline back as an install before the AI-DLC defaults (#83) had it. */
function firstPipeline(store: Store) {
  pipelineAs(store, FIRST_STAGES, FIRST_ROUTES);
}

/** Puts the Pipeline back as an install before Flows (#99) had it. */
function aiDlcPipeline(store: Store) {
  pipelineAs(store, AI_DLC_STAGES, AI_DLC_ROUTES);
}

/** Puts the Stages and Routes back as an install before Implement (#100) had them. */
function mattFlowsPipeline(store: Store) {
  pipelineAs(store, MATT_FLOWS_STAGES, MATT_FLOWS_ROUTES);
}

/** Leaves only the Stages `definitions` names, as they define them, with `routes`. */
function pipelineAs(
  store: Store,
  definitions: readonly StageDefinition[],
  routes: ReadonlyMap<string, readonly RouteDefinition[]>,
) {
  const first = new Map(definitions.map((s) => [s.name, s]));
  for (const stage of store.stages()) {
    const definition = first.get(stage.name);
    if (!definition) {
      store.deleteStage(stage.id);
      continue;
    }
    const { name: _, ...rest } = definition;
    store.updateStage(stage.id, rest);
  }
  const stages = store.stages();
  const idOf = (name: string | null) =>
    name === null ? null : (stages.find((s) => s.name === name)?.id ?? null);
  for (const stage of stages) {
    for (const route of stage.routes) store.deleteRoute(route.id);
    for (const route of routes.get(stage.name) ?? [])
      store.addRoute(stage.id, route.name, idOf(route.to));
  }
}

/** Each Stage's routes, as "name → target" lines. */
function routeShape(store: Store) {
  const stages = store.stages();
  const place = (id: string | null) =>
    id === null ? "Done" : (stages.find((s) => s.id === id)?.name ?? "?");
  return Object.fromEntries(
    stages.map((s) => [
      s.name,
      s.routes.map((r) => (r.name ? `${r.name} → ` : "→ ") + place(r.toStageId)),
    ]),
  );
}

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
  firstPipeline(store);
  const ws = store.createWorkspace("alpha", dir);
  const idea = store.createIdea(ws.id, "Dark mode", "");
  const stage = store.stages()[0];
  if (!stage) throw new Error("No Stages");
  store.moveIdea(idea.id, stage.id);
  return { store, idea, stage };
}

test("Sessions opened before Session opens were recorded are backfilled as one open each", () => {
  const { store, idea, stage } = seeded();
  const launch = stage.launch;
  store.addSession({
    id: "old",
    ideaId: idea.id,
    stageId: stage.id,
    conversationId: "c",
    launch,
  });
  store.close();
  rewind(2); // before Session opens were recorded

  const reopened = new Store(dir);
  expect(reopened.sessionOpens()).toMatchObject([
    { ideaId: idea.id, sessionId: "old", stageId: stage.id, carriedOn: false },
  ]);
  reopened.close();
});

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

test("an install's Spec and Tickets Prompts move to the new defaults only where never edited", () => {
  const store = new Store(dir);
  firstPipeline(store);
  const byName = (name: string) => {
    const found = store.stages().find((s) => s.name === name);
    if (!found) throw new Error(`No ${name}`);
    return found;
  };
  store.updateStage(byName("Spec").id, { prompt: "/to-spec" });
  store.updateStage(byName("Tickets").id, { prompt: "/to-tickets {{issue}} please" });
  const polish = store.addStage("Polish");
  store.updateStage(polish.id, { prompt: "/to-spec" });
  store.close();
  rewind(3); // before the Prompts named the Issue

  const reopened = new Store(dir);
  const prompts = Object.fromEntries(reopened.stages().map((s) => [s.name, s.prompt]));
  expect(prompts.Spec).toContain("Write the spec into {{issue}}");
  expect(prompts.Tickets).toBe("/to-tickets {{issue}} please");
  expect(prompts.Polish).toBe("/to-spec");
  reopened.close();
});

test("an install's Done Stage goes, and the Ideas at it become Done with the Move recorded", () => {
  const store = new Store(dir);
  firstPipeline(store);
  const ws = store.createWorkspace("alpha", dir);
  const done = store.addStage("Done");
  const shipped = store.addStage("Shipped");
  store.setOverrides(ws.id, done.id, { model: "haiku" });
  const finished = store.createIdea(ws.id, "Dark mode", "");
  store.moveIdea(finished.id, done.id);
  const other = store.createIdea(ws.id, "Search", "");
  store.moveIdea(other.id, shipped.id);
  store.close();
  rewind(4); // before Done left the Pipeline

  const reopened = new Store(dir);
  expect(reopened.stages().map((s) => s.name)).not.toContain("Done");
  expect(reopened.stages().map((s) => s.name)).toContain("Shipped");
  expect(reopened.overrides(ws.id)[done.id]).toBeUndefined();
  expect(reopened.idea(finished.id)).toMatchObject({
    stageId: null,
    doneAt: expect.any(Number),
  });
  expect(reopened.idea(other.id)).toMatchObject({ stageId: shipped.id, doneAt: null });
  expect(reopened.moves().at(-1)).toMatchObject({
    ideaId: finished.id,
    fromStageId: done.id,
    toStageId: null,
    toDone: true,
  });
  reopened.close();
});

test("an install's Stages get the default routes where names match, else a route to the next Stage, and the last can finish", () => {
  const store = new Store(dir);
  firstPipeline(store);
  const byName = (name: string) => {
    const found = store.stages().find((s) => s.name === name);
    if (!found) throw new Error(`No ${name}`);
    return found;
  };
  store.updateStage(byName("Build").id, { name: "Implement" });
  store.updateStage(byName("Review").id, { name: "review" });
  store.deleteStage(byName("Tickets").id);
  store.addStage("Polish");
  store.close();
  rewind(5); // before routes

  const reopened = new Store(dir);
  const stages = reopened.stages();
  const place = (id: string | null) =>
    id === null ? "Done" : (stages.find((s) => s.id === id)?.name ?? "?");
  const shape = Object.fromEntries(
    stages.map((s) => [
      s.name,
      s.routes.map((r) => (r.name ? `${r.name} → ` : "→ ") + place(r.toStageId)),
    ]),
  );
  // The routes migration ran on the first install's Stages; the AI-DLC Stages added after it
  // have their own test.
  expect(shape).toMatchObject({
    // Then the AI-DLC upgrade adds its routes to the Stages it adds (#83), and Flows (#99)
    // send the map to Chart.
    Grill: ["→ Spec", "Needs a prototype → Prototype", "Too big: chart a map → Chart"],
    // Its forward default is gone, so it goes to the next Stage; its step back stays.
    Spec: ["→ Implement", "Needs more grilling → Grill"],
    Implement: ["→ review"],
    review: ["→ Done", "Merged → Retro"], // names match ignoring case, as Stage names do
    Polish: ["→ Done"],
  });
  reopened.close();
});

test("an install from before the AI-DLC Pipeline gains its new Stages and Routes, and keeps what the owner edited (#83)", () => {
  const store = new Store(dir);
  firstPipeline(store);
  const byName = (name: string) => {
    const found = store.stages().find((s) => s.name === name);
    if (!found) throw new Error(`No ${name}`);
    return found;
  };
  store.updateStage(byName("Tickets").id, { name: "Slices" });
  store.updateStage(byName("Spec").id, { prompt: "/to-spec my way" });
  store.addRoute(byName("Build").id, "Hotfix", null);
  store.close();
  rewind(6); // before the AI-DLC defaults

  const reopened = new Store(dir);
  expect(reopened.stages().map((s) => s.name)).toEqual([
    "Grill",
    "Chart", // Flows (#99) add Chart, Research and Triage after the AI-DLC upgrade
    "Wayfind",
    "Prototype",
    "Research",
    "Decide",
    "Spec",
    "Slices", // renamed by the owner: no Tickets Stage comes back
    "Build",
    "Implement", // #100 adds Implement after Build
    "Review",
    "Retro",
    "Triage",
    "Diagnose",
  ]);
  const stage = (name: string) => reopened.stages().find((s) => s.name === name);
  expect(stage("Spec")?.prompt).toBe("/to-spec my way");
  expect(stage("Review")).toMatchObject({ policy: "continue" });
  expect(stage("Review")?.prompt).not.toContain("/code-review");
  expect(routeShape(reopened)).toEqual({
    // Grill and Review kept the first defaults, so they get the new ones.
    Grill: [
      "→ Spec",
      "Needs a prototype → Prototype",
      "Too big: chart a map → Chart",
      "Small: build it now → Implement",
    ],
    Chart: ["→ Wayfind", "No fog: grill it → Grill"],
    Wayfind: ["Way is clear → Spec", "Turned out small → Implement"],
    Prototype: ["Answered → Grill"],
    Research: ["→ Done"],
    Decide: ["Decided → Done"],
    Spec: ["→ Slices", "Needs more grilling → Grill"],
    Slices: ["→ Build"],
    Build: ["→ Review", "Hotfix → Done"], // edited by the owner: kept
    Implement: ["→ Review"],
    Review: [
      "Merged → Retro",
      "Changes requested → Build",
      "Changes requested → Implement",
    ],
    Retro: ["→ Done"],
    Triage: ["Ready for an agent → Implement", "Won't fix → Done"],
    Diagnose: ["Fixed → Review", "Needs a bigger change → Grill"],
  });
  reopened.close();
});

test("an edited Stage keeps its own routes and Launch options but gains the new Stages' routes and the new Prompt (#83 review)", () => {
  const store = new Store(dir);
  firstPipeline(store);
  const byName = (name: string) => {
    const found = store.stages().find((s) => s.name === name);
    if (!found) throw new Error(`No ${name}`);
    return found;
  };
  store.addRoute(byName("Grill").id, "Park it", null);
  store.updateStage(byName("Review").id, {
    launch: { model: "haiku", effort: "high", advisor: "off" },
  });
  store.close();
  rewind(6); // before the AI-DLC defaults

  const reopened = new Store(dir);
  expect(routeShape(reopened).Grill).toEqual([
    "→ Spec",
    "Small fix: skip the spec → Build",
    "Park it → Done",
    "Needs a prototype → Prototype",
    "Too big: chart a map → Chart", // then Flows (#99) send the map to Chart
  ]);
  const review = reopened.stages().find((s) => s.name === "Review");
  expect(review).toMatchObject({ policy: "continue", launch: { model: "haiku" } });
  expect(review?.prompt).not.toContain("/code-review");
  reopened.close();
});

/** A Stage of `store` by name. */
function stageNamed(store: Store, name: string) {
  const found = store.stages().find((s) => s.name === name);
  if (!found) throw new Error(`No ${name}`);
  return found;
}

test("an install from before Flows gains Matt Pocock's Flows and their Stages, and its Ideas join a Flow by their Stage (#99)", () => {
  const store = new Store(dir);
  aiDlcPipeline(store);
  const ws = store.createWorkspace("alpha", dir);
  const at = (title: string, stage: string) => {
    const idea = store.createIdea(ws.id, title, "");
    store.moveIdea(idea.id, stageNamed(store, stage).id);
    return idea;
  };
  const charting = at("Rewrite", "Wayfind");
  const prototyping = at("New board", "Prototype");
  const bug = at("Crash", "Diagnose");
  const building = at("Dark mode", "Build");
  const shipped = at("Search", "Wayfind");
  store.finishIdea(shipped.id);
  const queued = store.createIdea(ws.id, "Later", "");
  store.updateStage(stageNamed(store, "Spec").id, { prompt: "/to-spec my way" });
  store.close();
  rewind(7); // before Flows; Implement (#100) comes after them

  const reopened = new Store(dir);
  const stages = reopened.stages();
  const nameOf = (id: string) => stages.find((s) => s.id === id)?.name ?? "?";
  expect(
    reopened.flows().map((f) => [f.name, f.color, f.stageIds.map(nameOf).join(" → ")]),
  ).toEqual([
    ["Grill", "blue", "Grill → Spec → Tickets → Build → Review → Retro"],
    ["Small", "sky", "Grill → Implement → Review → Retro"],
    ["Wayfinder", "purple", "Chart → Wayfind → Spec → Tickets → Build → Review → Retro"],
    ["Triage", "amber", "Triage → Implement → Review → Retro"],
    ["Diagnose", "red", "Diagnose → Review → Retro"],
    ["Prototype", "green", "Prototype"],
    ["Research", "teal", "Research"],
    ["Decide", "pink", "Decide"],
  ]);
  const flowOf = (id: string) => {
    const flowId = reopened.idea(id).flowId;
    return reopened.flows().find((f) => f.id === flowId)?.name ?? null;
  };
  expect(flowOf(charting.id)).toBe("Wayfinder");
  expect(flowOf(prototyping.id)).toBe("Prototype");
  expect(flowOf(bug.id)).toBe("Diagnose");
  expect(flowOf(building.id)).toBe("Grill");
  expect(flowOf(shipped.id)).toBe("Wayfinder"); // by the Stage it finished at
  expect(flowOf(queued.id)).toBeNull();
  // Nothing else about the Ideas changes.
  expect(reopened.idea(charting.id).stageId).toBe(stageNamed(reopened, "Wayfind").id);
  expect(reopened.idea(shipped.id).doneAt).not.toBeNull();
  expect(routeShape(reopened)).toMatchObject({
    Grill: [
      "→ Spec",
      "Needs a prototype → Prototype",
      "Too big: chart a map → Chart",
      "Small: build it now → Implement",
    ],
    Chart: ["→ Wayfind", "No fog: grill it → Grill"],
    Research: ["→ Done"],
    Triage: ["Ready for an agent → Implement", "Won't fix → Done"],
  });
  expect(stageNamed(reopened, "Spec").prompt).toBe("/to-spec my way");
  expect(stageNamed(reopened, "Wayfind").prompt).toContain("next ticket");
  expect(stageNamed(reopened, "Grill").policy).toBe("continue");
  reopened.close();
});

test("an edited Wayfind Prompt and a map route the Owner sent elsewhere stay as they are (#99)", () => {
  const store = new Store(dir);
  aiDlcPipeline(store);
  store.updateStage(stageNamed(store, "Wayfind").id, { prompt: "/wayfinder my way" });
  const grill = stageNamed(store, "Grill");
  const map = grill.routes.find((r) => r.name === "Too big: chart a map");
  if (!map) throw new Error("No map route");
  store.updateRoute(map.id, { to: stageNamed(store, "Prototype").id });
  store.close();
  rewind(7);

  const reopened = new Store(dir);
  expect(stageNamed(reopened, "Wayfind").prompt).toBe("/wayfinder my way");
  expect(routeShape(reopened).Grill).toContain("Too big: chart a map → Prototype");
  reopened.close();
});

test("an install from before Return Prompts gains Grill's, keeps the Owner's Prompt, and other Stages type their Prompt on return (#101)", () => {
  const store = new Store(dir);
  store.updateStage(stageNamed(store, "Grill").id, { prompt: "/grill-with-docs my way" });
  store.close();
  rewind(14);

  const reopened = new Store(dir);
  const grill = stageNamed(reopened, "Grill");
  expect(grill.prompt).toBe("/grill-with-docs my way");
  expect(grill.returnPrompt).toBe(
    DEFAULT_STAGES.find((s) => s.name === "Grill")?.returnPrompt,
  );
  expect(
    reopened
      .stages()
      .filter((s) => s.returnPrompt !== "")
      .map((s) => s.name),
  ).toEqual(["Grill"]);
  expect(reopened.addStage("Polish").returnPrompt).toBe("");
  reopened.close();
});

test("an install from before Implement gains it, sends small work there and draws the Small line, and a triaged Idea at Build moves to Grill's line (#100)", () => {
  const store = new Store(dir);
  mattFlowsPipeline(store);
  store.updateStage(stageNamed(store, "Build").id, { prompt: "/implement-spec my way" });
  const ws = store.createWorkspace("alpha", dir);
  const triaged = store.createIdea(ws.id, "Triaged", "");
  store.moveIdea(triaged.id, stageNamed(store, "Build").id);
  const reviewing = store.createIdea(ws.id, "Reviewing", "");
  store.moveIdea(reviewing.id, stageNamed(store, "Review").id);
  store.close();
  rewind(13); // before Implement
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.prepare(
    "UPDATE ideas SET flow_id = (SELECT id FROM flows WHERE name = 'Triage') WHERE title IN ('Triaged', 'Reviewing')",
  ).run();
  db.close();

  const reopened = new Store(dir);
  const stages = reopened.stages();
  const nameOf = (id: string) => stages.find((s) => s.id === id)?.name ?? "?";
  expect(stages.map((s) => s.name).slice(8, 11)).toEqual([
    "Build",
    "Implement",
    "Review",
  ]);
  expect(stageNamed(reopened, "Implement")).toMatchObject({
    policy: "fresh",
    launch: stageNamed(reopened, "Build").launch,
  });
  expect(stageNamed(reopened, "Implement").prompt).toMatch(/^\/implement \{\{issue\}\}/);
  expect(stageNamed(reopened, "Build").prompt).toBe("/implement-spec my way");
  expect(
    reopened.flows().map((f) => [f.name, f.color, f.stageIds.map(nameOf).join(" → ")]),
  ).toEqual([
    ["Grill", "blue", "Grill → Spec → Tickets → Build → Review → Retro"],
    ["Small", "sky", "Grill → Implement → Review → Retro"],
    ["Wayfinder", "purple", "Chart → Wayfind → Spec → Tickets → Build → Review → Retro"],
    ["Triage", "amber", "Triage → Implement → Review → Retro"],
    ["Diagnose", "red", "Diagnose → Review → Retro"],
    ["Prototype", "green", "Prototype"],
    ["Research", "teal", "Research"],
    ["Decide", "pink", "Decide"],
  ]);
  expect(routeShape(reopened)).toMatchObject({
    Grill: [
      "→ Spec",
      "Needs a prototype → Prototype",
      "Too big: chart a map → Chart",
      "Small: build it now → Implement",
    ],
    Wayfind: ["Way is clear → Spec", "Turned out small → Implement"],
    Implement: ["→ Review"],
    Review: [
      "Merged → Retro",
      "Changes requested → Build",
      "Changes requested → Implement",
    ],
    Triage: ["Ready for an agent → Implement", "Won't fix → Done"],
  });
  const flowOf = (id: string) => {
    const flowId = reopened.idea(id).flowId;
    return reopened.flows().find((f) => f.id === flowId)?.name ?? null;
  };
  // Triage's line no longer reaches Build; Review it still does.
  expect([nameOf(reopened.idea(triaged.id).stageId ?? ""), flowOf(triaged.id)]).toEqual([
    "Build",
    "Grill",
  ]);
  expect(flowOf(reviewing.id)).toBe("Triage");
  reopened.close();
});

test("an install whose Owner deleted Build still draws the Small line and runs Triage through Implement (#100)", () => {
  const store = new Store(dir);
  mattFlowsPipeline(store);
  store.deleteStage(stageNamed(store, "Build").id);
  store.close();
  rewind(13);

  const reopened = new Store(dir);
  const stages = reopened.stages();
  const nameOf = (id: string) => stages.find((s) => s.id === id)?.name ?? "?";
  expect(
    Object.fromEntries(
      reopened.flows().map((f) => [f.name, f.stageIds.map(nameOf).join(" → ")]),
    ),
  ).toMatchObject({
    Small: "Grill → Implement → Review → Retro",
    Triage: "Triage → Implement → Review → Retro",
  });
  reopened.close();
});

test("small-work Routes the Owner edited stay as they are, and Review without its Build Route gains none (#100)", () => {
  const store = new Store(dir);
  mattFlowsPipeline(store);
  const routeOf = (stage: string, name: string) => {
    const found = stageNamed(store, stage).routes.find((r) => r.name === name);
    if (!found) throw new Error(`No ${name} on ${stage}`);
    return found;
  };
  store.updateRoute(routeOf("Triage", "Ready for an agent").id, {
    to: stageNamed(store, "Spec").id,
  });
  store.updateRoute(routeOf("Grill", "Small: build it now").id, { name: "Tiny" });
  store.deleteRoute(routeOf("Review", "Changes requested").id);
  store.close();
  rewind(13);

  const reopened = new Store(dir);
  expect(routeShape(reopened)).toMatchObject({
    Grill: [
      "→ Spec",
      "Needs a prototype → Prototype",
      "Too big: chart a map → Chart",
      "Tiny → Build",
    ],
    Wayfind: ["Way is clear → Spec", "Turned out small → Implement"],
    Review: ["Merged → Retro"],
    Triage: ["Ready for an agent → Spec", "Won't fix → Done"],
  });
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
    Grill: "Most Ideas: grill, spec, tickets, build, review",
    Small: "Work with no tickets: grill, implement, review",
    Decide: "One decision of a map, grilled on its own",
    Spike: "",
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
