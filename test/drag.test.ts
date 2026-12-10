import { expect, test } from "vitest";
import type { Idea, Route, Stage } from "../src/shared/api.ts";
import { dropOn, dropOnQueue, dropWords } from "../web/src/drag.ts";
import type { BoardLine } from "../web/src/metro.ts";
import { DONE } from "../web/src/place.ts";

/** #96: where an Idea chip may be dropped on a Metro line, and the Move a drop makes. */
const route = (from: string, toStageId: string | null, name = ""): Route => ({
  id: `${from}-${toStageId}`,
  toStageId,
  name,
});
const stage = (id: string, routes: Route[] = []): Stage => ({
  id,
  name: id,
  prompt: "",
  policy: "fresh",
  launch: { model: "opus", effort: "high", advisor: "off" },
  routes,
});
const review = stage("review", [
  route("review", null),
  route("review", "build", "Changes requested"),
]);
const build = stage("build", [route("build", "review")]);
const grill: BoardLine = {
  id: "grill",
  name: "Grill",
  color: "blue",
  stages: [stage("spec"), build, review],
};
const diagnose: BoardLine = {
  id: "diagnose",
  name: "Diagnose",
  color: "red",
  stages: [stage("diagnose"), review],
};
const idea = (place: Partial<Idea>): Idea =>
  ({ id: "i", stageId: null, doneAt: null, flowId: null, ...place }) as Idea;

test("a queued Idea dropped on a line's stop starts that line's Flow there", () => {
  expect(dropOn(idea({}), diagnose, "diagnose")).toEqual({
    kind: "move",
    to: "diagnose",
    flowId: "diagnose",
  });
});

test("a queued Idea can't be finished by a drop on Done", () => {
  expect(dropOn(idea({}), grill, DONE)).toBeNull();
});

test("a drop along the Idea's line takes the Route to that stop, where there is one", () => {
  const atReview = idea({ stageId: "review", flowId: "grill" });
  expect(dropOn(atReview, grill, "build")).toEqual({
    kind: "route",
    route: review.routes[1],
  });
  expect(dropOn(atReview, grill, DONE)).toEqual({
    kind: "route",
    route: review.routes[0],
  });
});

test("a drop along the line with no Route to that stop moves the Idea there", () => {
  const atBuild = idea({ stageId: "build", flowId: "grill" });
  expect(dropOn(atBuild, grill, DONE)).toEqual({ kind: "finish" });
  const atReview = idea({ stageId: "review", flowId: "grill" });
  expect(dropOn(atReview, grill, "spec")).toEqual({
    kind: "move",
    to: "spec",
    flowId: "grill",
  });
});

test("a drop on the Idea's own stop does nothing", () => {
  expect(dropOn(idea({ stageId: "build", flowId: "grill" }), grill, "build")).toBeNull();
});

test("a Done Idea comes back onto its own line's Stages", () => {
  const done = idea({ doneAt: 5, flowId: "grill" });
  expect(dropOn(done, grill, "build")).toEqual({
    kind: "move",
    to: "build",
    flowId: "grill",
  });
  expect(dropOn(done, grill, DONE)).toBeNull();
});

test("an Idea on one line can't be dropped on another: that is a transfer, from the sheet", () => {
  const atReview = idea({ stageId: "review", flowId: "grill" });
  expect(dropOn(atReview, diagnose, "diagnose")).toBeNull();
  expect(dropOn(atReview, diagnose, "review")).toBeNull();
});

test("on the line of no Flow, a Move names no Flow", () => {
  const none: BoardLine = {
    id: null,
    name: "No Flow",
    color: null,
    stages: [stage("x")],
  };
  expect(dropOn(idea({}), none, "x")).toEqual({ kind: "move", to: "x", flowId: null });
});

test("a drop on the Idea queue takes the Idea back off the Pipeline", () => {
  expect(dropOnQueue(idea({ stageId: "review", flowId: "grill" }))).toEqual({
    kind: "move",
    to: null,
    flowId: null,
  });
  expect(dropOnQueue(idea({ doneAt: 5, flowId: "grill" }))).toEqual({
    kind: "move",
    to: null,
    flowId: null,
  });
  expect(dropOnQueue(idea({}))).toBeNull();
});

test("the chip in the air says what a drop does", () => {
  const atReview = idea({ stageId: "review", flowId: "grill" });
  const words = (line: BoardLine, stop: string, who = atReview) => {
    const drop = dropOn(who, line, stop);
    return drop && dropWords(drop, who, line.stages, line);
  };
  expect(words(grill, "build")).toEqual({
    label: "Changes requested",
    targetLabel: "build",
  });
  expect(words(grill, DONE)).toEqual({ label: "Finish" });
  expect(words(grill, "spec")).toEqual({ label: "Move to spec" });
  expect(words(diagnose, "diagnose", idea({}))).toEqual({ label: "Start Diagnose" });
  expect(words(diagnose, "review", idea({}))).toEqual({
    label: "Start Diagnose at review",
  });
  const back = dropOnQueue(atReview);
  expect(back && dropWords(back, atReview, grill.stages, null)).toEqual({
    label: "Back to the Idea queue",
  });
});
