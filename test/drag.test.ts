import { expect, test } from "vitest";
import type { Idea, Route, Stage } from "../src/shared/api.ts";
import {
  dragAnnouncements,
  dropOn,
  dropOnQueue,
  dropWords,
  nextStop,
} from "../web/src/drag.ts";
import type { BoardLine } from "../web/src/metro.ts";
import { DONE } from "../web/src/place.ts";

/** #96: where an Idea chip may be dropped on a Metro line, and the Move a drop makes. */
const route = (from: string, toStageId: string | null, name = ""): Route => ({
  id: `${from}-${toStageId}`,
  toStageId,
  name,
  reason: "",
  suggested: false,
});
const stage = (id: string, routes: Route[] = []): Stage => ({
  id,
  name: id,
  prompt: "",
  returnPrompt: "",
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

/** #97: a chip held from the keyboard goes stop to stop with the arrow keys, announced. */
const stops = [
  { id: "queue", reachable: true },
  { id: "spec", reachable: true },
  { id: "build", reachable: true },
  { id: "review", reachable: false },
  { id: "retro", reachable: true },
  { id: "elsewhere", reachable: false },
];

test("an arrow key goes to the next stop along the board that takes a drop", () => {
  expect(nextStop(stops, "review", "forward")?.id).toBe("retro");
  expect(nextStop(stops, "review", "back")?.id).toBe("build");
  expect(nextStop(stops, "spec", "back")?.id).toBe("queue");
  expect(nextStop(stops, "retro", "forward")).toBeUndefined();
  expect(nextStop(stops, "gone", "forward")).toBeUndefined();
});

test("the live region says, in the domain's words, what is held and what a drop does", () => {
  expect(dragAnnouncements.pickedUp("Dark mode")).toBe(
    "Picked up Dark mode. The arrow keys go between the stops it can reach, Space drops it, Escape puts it back.",
  );
  expect(
    dragAnnouncements.over("Dark mode", "Retro", {
      label: "Merged",
      targetLabel: "Retro",
    }),
  ).toBe("Dark mode over Retro: Merged, to Retro.");
  expect(dragAnnouncements.over("Dark mode", "Spec", { label: "Move to Spec" })).toBe(
    "Dark mode over Spec: Move to Spec.",
  );
  expect(dragAnnouncements.over("Dark mode", undefined, undefined)).toBe(
    "Dark mode is over no stop it can go to.",
  );
  expect(
    dragAnnouncements.dropped("Dark mode", { label: "Merged", targetLabel: "Retro" }),
  ).toBe("Dark mode: Merged, to Retro.");
  expect(dragAnnouncements.dropped("Dark mode", undefined)).toBe(
    "Dark mode put back. Nothing moved.",
  );
  expect(dragAnnouncements.putBack("Dark mode")).toBe(
    "Dark mode put back. Nothing moved.",
  );
});
