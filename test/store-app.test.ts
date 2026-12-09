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

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kf-store-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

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
  // The database as it stood before Session opens were recorded.
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.exec(
    "DROP TABLE session_opens; ALTER TABLE ideas DROP COLUMN issue_error; PRAGMA user_version = 2;",
  );
  db.close();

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
  // The database as it stood before the Prompts named the Issue.
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.exec("ALTER TABLE ideas DROP COLUMN issue_error; PRAGMA user_version = 3;");
  db.close();

  const reopened = new Store(dir);
  const prompts = Object.fromEntries(reopened.stages().map((s) => [s.name, s.prompt]));
  expect(prompts.Spec).toContain("Write the spec into {{issue}}");
  expect(prompts.Tickets).toBe("/to-tickets {{issue}} please");
  expect(prompts.Polish).toBe("/to-spec");
  reopened.close();
});

test("an install's Done Stage goes, and the Ideas at it become Done with the Move recorded", () => {
  const store = new Store(dir);
  const ws = store.createWorkspace("alpha", dir);
  const done = store.addStage("Done");
  const shipped = store.addStage("Shipped");
  store.setOverrides(ws.id, done.id, { model: "haiku" });
  const finished = store.createIdea(ws.id, "Dark mode", "");
  store.moveIdea(finished.id, done.id);
  const other = store.createIdea(ws.id, "Search", "");
  store.moveIdea(other.id, shipped.id);
  store.close();
  // The database as it stood before Done left the Pipeline.
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.exec(`
    ALTER TABLE ideas DROP COLUMN done_at;
    ALTER TABLE moves DROP COLUMN from_done;
    ALTER TABLE moves DROP COLUMN to_done;
    PRAGMA user_version = 4;
  `);
  db.close();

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
