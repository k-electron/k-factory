import { expect, test } from "vitest";
import type { Route, Stage } from "../src/shared/api.ts";
import { metroGraph } from "../web/src/metro.ts";
import { DONE, IDEA_QUEUE } from "../web/src/place.ts";

const route = (stageId: string, toStageId: string | null, name = ""): Route => ({
  id: `${stageId}-${toStageId}`,
  stageId,
  toStageId,
  name,
});
const stage = (id: string, routes: Route[] = []): Stage => ({
  id,
  name: id.toUpperCase(),
  prompt: "",
  policy: "fresh",
  launch: { model: "opus", effort: "high", advisor: "off" },
  routes,
});

test("the stops are the Idea queue, every Stage in order, then Done", () => {
  const { stops } = metroGraph([stage("a"), stage("b")]);
  expect(stops).toEqual([
    { id: IDEA_QUEUE, name: "Idea queue" },
    { id: "a", name: "A" },
    { id: "b", name: "B" },
    { id: DONE, name: "Done" },
  ]);
});

test("the main line joins neighbouring stops, named by a Route between them", () => {
  const { lines } = metroGraph([
    stage("a", [route("a", "b", "Ready")]),
    stage("b"),
    stage("c", [route("c", null, "Ship")]),
  ]);
  expect(lines.filter((line) => line.kind === "main")).toEqual([
    { from: IDEA_QUEUE, to: "a", name: "", kind: "main" },
    { from: "a", to: "b", name: "Ready", kind: "main" },
    { from: "b", to: "c", name: "", kind: "main" },
    { from: "c", to: DONE, name: "Ship", kind: "main" },
  ]);
});

test("a Route past its neighbour is a skip, and one to an earlier Stage a back line", () => {
  const { lines } = metroGraph([
    stage("a", [route("a", "c", "Small")]),
    stage("b", [route("b", null, "Drop it")]),
    stage("c", [route("c", "a", "Again")]),
  ]);
  expect(lines.filter((line) => line.kind !== "main")).toEqual([
    { from: "a", to: "c", name: "Small", kind: "skip" },
    { from: "b", to: DONE, name: "Drop it", kind: "skip" },
    { from: "c", to: "a", name: "Again", kind: "back" },
  ]);
});
