import { expect, test } from "vitest";
import type { Route, Stage } from "../src/shared/api.ts";
import { arcLevels, metroGraph } from "../web/src/metro.ts";
import { DONE, IDEA_QUEUE } from "../web/src/place.ts";

const route = (stageId: string, toStageId: string | null, name = ""): Route => ({
  id: `${stageId}-${toStageId}`,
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

test("arcs that overlap along the line get separate levels, the shortest lowest", () => {
  const graph = metroGraph([
    stage("a", [route("a", "c", "Small"), route("a", null, "Drop it")]),
    stage("b", [route("b", "a", "Again")]),
    stage("c", [route("c", null, "Ship it")]),
    stage("d", [route("d", "b", "Redo")]),
  ]);
  const levels = arcLevels(graph);
  const of = (name: string) => [...levels].find(([line]) => line.name === name)?.[1];
  // a→b back to a spans one gap; a→c spans two; they overlap, so "Again" sits under "Small".
  expect(of("Again")).toBe(0);
  expect(of("Small")).toBe(1);
  // c→Done starts where a→c ends, so it shares the lowest level.
  expect(of("Ship it")).toBe(0);
  // d→b overlaps c→Done and a→c; a→Done overlaps them all and goes highest.
  expect(of("Redo")).toBe(2);
  expect(of("Drop it")).toBe(3);
  // The main line has no level.
  expect(
    graph.lines.filter((line) => line.kind === "main").map((line) => levels.get(line)),
  ).toEqual(Array(graph.stops.length - 1).fill(undefined));
});
