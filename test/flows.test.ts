/** Flows (#99): Matt Pocock's flows as lines over shared Stages, and how a Move picks one. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { Refused, Store } from "../src/server/store.ts";

let dir: string;
let store: Store;
let workspaceId: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kf-flows-"));
  store = new Store(dir);
  workspaceId = store.createWorkspace("alpha", dir).id;
});
afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

const stage = (name: string) => {
  const found = store.stages().find((s) => s.name === name);
  if (!found) throw new Error(`No Stage ${name}`);
  return found;
};
const flow = (name: string) => {
  const found = store.flows().find((f) => f.name === name);
  if (!found) throw new Error(`No Flow ${name}`);
  return found;
};
const flowOf = (ideaId: string) => {
  const flowId = store.idea(ideaId).flowId;
  return store.flows().find((f) => f.id === flowId)?.name ?? null;
};
const newIdea = () => store.createIdea(workspaceId, "Dark mode", "").id;
const routeTo = (stageName: string, routeName: string, to: string) => {
  const found = stage(stageName).routes.find(
    (r) => r.name === routeName && r.toStageId === stage(to).id,
  );
  if (!found) throw new Error(`No route ${routeName} to ${to} on ${stageName}`);
  return found;
};
const route = (stageName: string, routeName: string) => {
  const found = stage(stageName).routes.find((r) => r.name === routeName);
  if (!found) throw new Error(`No route ${routeName} on ${stageName}`);
  return found;
};

test("a new install has Matt Pocock's Flows over shared Stages, in #98's order and colours", () => {
  const nameOf = (id: string) => store.stages().find((s) => s.id === id)?.name;
  expect(
    store.flows().map((f) => [f.name, f.color, f.stageIds.map(nameOf).join(" → ")]),
  ).toEqual([
    ["Grill", "blue", "Grill → Spec → Tickets → Build → Retro"],
    ["Small", "sky", "Grill → Implement → Retro"],
    ["Wayfinder", "purple", "Chart → Wayfind → Spec → Tickets → Build → Retro"],
    ["Triage", "amber", "Triage → Implement → Retro"],
    ["Diagnose", "red", "Diagnose → Retro"],
    ["Prototype", "green", "Prototype"],
    ["Research", "teal", "Research"],
    ["Decide", "pink", "Decide"],
  ]);
});

test("a Move from the Idea queue onto a Stage puts the Idea on the first Flow with that Stage", () => {
  const cases: Array<[string, string]> = [
    ["Build", "Grill"],
    ["Implement", "Small"],
    ["Chart", "Wayfinder"],
    ["Triage", "Triage"],
    ["Diagnose", "Diagnose"],
    ["Prototype", "Prototype"],
    ["Research", "Research"],
    ["Decide", "Decide"],
  ];
  for (const [stageName, flowName] of cases) {
    const id = newIdea();
    store.moveIdea(id, stage(stageName).id);
    expect([stageName, flowOf(id)]).toEqual([stageName, flowName]);
  }
});

test("a Move to a Stage on the Idea's Flow keeps the Flow, even where another Flow has it first", () => {
  const id = newIdea();
  store.moveIdea(id, stage("Triage").id);
  store.moveIdea(id, stage("Implement").id);
  expect(flowOf(id)).toBe("Triage");
  store.takeRoute(id, routeTo("Implement", "", "Retro").id);
  expect(flowOf(id)).toBe("Triage");
});

test("small work runs /implement: a small Grill Idea and a small map go onto Small, a triaged Issue stays on Triage (#100)", () => {
  const small = newIdea();
  store.moveIdea(small, stage("Grill").id);
  store.takeRoute(small, route("Grill", "Small: build it now").id);
  expect([store.idea(small).stageId, flowOf(small)]).toEqual([
    stage("Implement").id,
    "Small",
  ]);
  store.takeRoute(small, route("Implement", "").id);
  expect([store.idea(small).stageId, flowOf(small)]).toEqual([
    stage("Retro").id,
    "Small",
  ]);

  const map = newIdea();
  store.moveIdea(map, stage("Wayfind").id);
  store.takeRoute(map, route("Wayfind", "Turned out small").id);
  expect([store.idea(map).stageId, flowOf(map)]).toEqual([
    stage("Implement").id,
    "Small",
  ]);

  const triaged = newIdea();
  store.moveIdea(triaged, stage("Triage").id);
  store.takeRoute(triaged, route("Triage", "Ready for an agent").id);
  expect([store.idea(triaged).stageId, flowOf(triaged)]).toEqual([
    stage("Implement").id,
    "Triage",
  ]);
});

test("a triaged Issue that needs a human goes onto Grill's line at Grill; a fixed bug goes on to Retro (#886)", () => {
  const triaged = newIdea();
  store.moveIdea(triaged, stage("Triage").id);
  expect(stage("Triage").routes.map((r) => r.name)).toEqual([
    "Ready for an agent",
    "Ready for a human",
    "Won't fix",
  ]);
  store.takeRoute(triaged, route("Triage", "Ready for a human").id);
  expect([store.idea(triaged).stageId, flowOf(triaged)]).toEqual([
    stage("Grill").id,
    "Grill",
  ]);

  const bug = newIdea();
  store.moveIdea(bug, stage("Diagnose").id);
  store.takeRoute(bug, route("Diagnose", "Fixed").id);
  expect([store.idea(bug).stageId, flowOf(bug)]).toEqual([stage("Retro").id, "Diagnose"]);
});

test("a Move off the Idea's Flow puts it on the first Flow with the new Stage", () => {
  const id = newIdea();
  store.moveIdea(id, stage("Diagnose").id);
  store.moveIdea(id, stage("Spec").id);
  expect(flowOf(id)).toBe("Grill");
});

test("Routes carry an Idea between Flows: a map onto Wayfinder, a Prototype's answer back to Grill", () => {
  const big = newIdea();
  store.moveIdea(big, stage("Grill").id);
  store.takeRoute(big, route("Grill", "Too big: chart a map").id);
  expect(store.idea(big).stageId).toBe(stage("Chart").id);
  expect(flowOf(big)).toBe("Wayfinder");

  const unsure = newIdea();
  store.moveIdea(unsure, stage("Grill").id);
  store.takeRoute(unsure, route("Grill", "Needs a prototype").id);
  expect(flowOf(unsure)).toBe("Prototype");
  store.takeRoute(unsure, route("Prototype", "Answered").id);
  expect(flowOf(unsure)).toBe("Grill");
});

test("a Move can name the Flow, which must have the Stage", () => {
  const id = newIdea();
  store.moveIdea(id, stage("Retro").id, flow("Wayfinder").id);
  expect(flowOf(id)).toBe("Wayfinder");
  // At a shared Stage, naming another Flow changes lines without a Move.
  const moves = store.moves().length;
  store.moveIdea(id, stage("Retro").id, flow("Triage").id);
  expect(flowOf(id)).toBe("Triage");
  expect(store.moves()).toHaveLength(moves);
  expect(() => store.moveIdea(id, stage("Spec").id, flow("Triage").id)).toThrow(Refused);
  expect(flowOf(id)).toBe("Triage");
});

test("the Idea queue is on no Flow, and Done keeps the Idea's Flow", () => {
  const id = newIdea();
  expect(store.idea(id).flowId).toBeNull();
  store.moveIdea(id, stage("Diagnose").id);
  store.finishIdea(id);
  expect(flowOf(id)).toBe("Diagnose");
  store.moveIdea(id, null);
  expect(store.idea(id).flowId).toBeNull();
});

test("a Stage added in Settings is on no Flow, and a removed Stage leaves its Flows", () => {
  const deploy = store.addStage("Deploy");
  const id = newIdea();
  store.moveIdea(id, deploy.id);
  expect(store.idea(id).flowId).toBeNull();
  store.deleteStage(stage("Tickets").id);
  expect(flow("Grill").stageIds).not.toContain(undefined);
  expect(flow("Grill").stageIds.map((s) => store.stage(s).name)).toEqual([
    "Grill",
    "Spec",
    "Build",
    "Retro",
  ]);
});
