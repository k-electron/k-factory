/** The Store's migrations and the API's change announcements, without tmux or a server. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createApp } from "../src/server/app.ts";
import { Changes } from "../src/server/changes.ts";
import type { Moves } from "../src/server/moves.ts";
import type { Sessions } from "../src/server/sessions.ts";
import { Store } from "../src/server/store.ts";
import { FIRST_ROUTES, FIRST_STAGES } from "../src/shared/pipeline.ts";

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
};

/** Puts the Pipeline back as an install before the AI-DLC defaults (#83) had it. */
function firstPipeline(store: Store) {
  const first = new Map(FIRST_STAGES.map((s) => [s.name, s]));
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
    for (const route of FIRST_ROUTES.get(stage.name) ?? [])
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
  const app = createApp({ store, sessions: {} as Sessions, moves: failing, changes });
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
    // Then the AI-DLC upgrade adds its routes to the Stages it adds (#83).
    Grill: ["→ Spec", "Needs a prototype → Prototype", "Too big: chart a map → Wayfind"],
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
    "Wayfind",
    "Prototype",
    "Spec",
    "Slices", // renamed by the owner: no Tickets Stage comes back
    "Build",
    "Review",
    "Retro",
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
      "Too big: chart a map → Wayfind",
      "Small: build it now → Build",
    ],
    Wayfind: ["Way is clear → Spec", "Turned out small → Build"],
    Prototype: ["Answered → Grill"],
    Spec: ["→ Slices", "Needs more grilling → Grill"],
    Slices: ["→ Build"],
    Build: ["→ Review", "Hotfix → Done"], // edited by the owner: kept
    Review: ["Merged → Retro", "Changes requested → Build"],
    Retro: ["→ Done"],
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
    "Too big: chart a map → Wayfind",
  ]);
  const review = reopened.stages().find((s) => s.name === "Review");
  expect(review).toMatchObject({ policy: "continue", launch: { model: "haiku" } });
  expect(review?.prompt).not.toContain("/code-review");
  reopened.close();
});
