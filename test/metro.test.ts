import { expect, test } from "vitest";
import type { Flow, Idea, Move, Route, Stage } from "../src/shared/api.ts";
import { arcLevels, boardLines, lineToOpen, metroGraph } from "../web/src/metro.ts";
import { DONE } from "../web/src/place.ts";

const route = (stageId: string, toStageId: string | null, name = ""): Route => ({
  id: `${stageId}-${toStageId}`,
  toStageId,
  name,
  reason: "",
  suggested: false,
});
const stage = (id: string, routes: Route[] = []): Stage => ({
  id,
  name: id.toUpperCase(),
  prompt: "",
  returnPrompt: "",
  policy: "fresh",
  launch: { model: "opus", effort: "high", advisor: "off" },
  routes,
});

test("the stops are the line's Stages in order, then Done", () => {
  const { stops } = metroGraph([stage("a"), stage("b")]);
  expect(stops).toEqual([
    { id: "a", name: "A" },
    { id: "b", name: "B" },
    { id: DONE, name: "Done" },
  ]);
});

test("the main line joins neighbouring stops, named by a Route between them", () => {
  const { tracks: lines } = metroGraph([
    stage("a", [route("a", "b", "Ready")]),
    stage("b"),
    stage("c", [route("c", null, "Ship")]),
  ]);
  expect(lines.filter((line) => line.kind === "main")).toEqual([
    { from: "a", to: "b", name: "Ready", kind: "main" },
    { from: "b", to: "c", name: "", kind: "main" },
    { from: "c", to: DONE, name: "Ship", kind: "main" },
  ]);
});

test("a Route past its neighbour is a skip, and one to an earlier Stage a back line", () => {
  const { tracks: lines } = metroGraph([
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
    graph.tracks.filter((line) => line.kind === "main").map((line) => levels.get(line)),
  ).toEqual(Array(graph.stops.length - 1).fill(undefined));
});

test("a Route to a Stage off the line is a transfer, and isn't drawn", () => {
  const { tracks: lines } = metroGraph([
    stage("a", [route("a", "elsewhere", "Too big"), route("a", "b", "")]),
    stage("b"),
  ]);
  expect(lines.map((line) => line.name)).not.toContain("Too big");
});

const flow = (id: string, stageIds: string[]): Flow => ({
  id,
  name: id.toUpperCase(),
  color: "blue",
  description: "",
  stageIds,
});

test("the board draws a line per Flow, and one for the Stages on no Flow", () => {
  const stages = [stage("a"), stage("b"), stage("c"), stage("x")];
  const lines = boardLines(stages, [flow("one", ["a", "b"]), flow("two", ["c", "a"])]);
  expect(lines.map((line) => [line.id, line.stages.map((s) => s.id)])).toEqual([
    ["one", ["a", "b"]],
    ["two", ["c", "a"]],
    [null, ["x"]],
  ]);
  expect(lines[2]?.name).toBe("No Flow");
});

test("with every Stage on a Flow, there's no line for none", () => {
  const lines = boardLines([stage("a")], [flow("one", ["a"])]);
  expect(lines.map((line) => line.id)).toEqual(["one"]);
  // An Idea on no Flow (Done from one) still gets a line, so it isn't lost.
  expect(boardLines([stage("a")], [flow("one", ["a"])], true).map((l) => l.id)).toEqual([
    "one",
    null,
  ]);
});

const idea = (id: string, flowId: string | null): Idea =>
  ({ id, flowId }) as unknown as Idea;
const move = (ideaId: string, at: number): Move =>
  ({ id: `${ideaId}-${at}`, ideaId, createdAt: at }) as unknown as Move;

test("the board opens on the line of the Idea that moved last", () => {
  const ideas = [idea("i", "one"), idea("j", "two"), idea("k", null)];
  expect(lineToOpen(ideas, [move("i", 1), move("j", 2)], ["one", "two"])).toBe("two");
  expect(
    lineToOpen(ideas, [move("j", 1), move("i", 2), move("k", 3)], ["one", "two"]),
  ).toBe("one");
  expect(lineToOpen(ideas, [], ["one", "two"])).toBe("one");
});
