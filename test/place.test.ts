import { describe, expect, test } from "vitest";
import type { Idea, Move, Stage } from "../src/shared/api.ts";
import {
  ideaWhere,
  isBackRoute,
  moveLabel,
  routesOffered,
  routeWords,
} from "../web/src/place.ts";

const stage = (id: string, name: string): Stage => ({
  id,
  name,
  prompt: "",
  returnPrompt: "",
  policy: "fresh",
  launch: { model: "opus", effort: "high", advisor: "off" },
  routes: [],
});
const stages = [stage("b", "Build"), stage("r", "Review")];
const move = (change: Partial<Move>): Move => ({
  id: "m",
  ideaId: "i",
  fromStageId: "r",
  toStageId: "b",
  fromDone: false,
  toDone: false,
  routeName: "",
  notPlanned: false,
  createdAt: 0,
  ...change,
});

test("a Move to Done from an Issue closed as not planned says so", () => {
  expect(
    moveLabel(stages, move({ toStageId: null, toDone: true, notPlanned: true })),
  ).toBe("Review → Done: Not planned");
});

test("a Move along a named route reads with the route's name", () => {
  expect(moveLabel(stages, move({ routeName: "Changes requested" }))).toBe(
    "Review → Build: Changes requested",
  );
});

test("a Move without a route name reads as where it went", () => {
  expect(moveLabel(stages, move({}))).toBe("Review → Build");
  expect(moveLabel(stages, move({ toStageId: null, toDone: true }))).toBe(
    "Review → Done",
  );
});

describe("Routes on the board", () => {
  const pipeline = [stage("g", "Grill"), stage("b", "Build"), stage("r", "Review")];
  const route = (name: string, toStageId: string | null) => ({
    id: name,
    name,
    toStageId,
  });

  test("a Route to an earlier Stage is a back move; forward, skip and Finish are not", () => {
    expect(isBackRoute(pipeline, "r", route("Changes requested", "b"))).toBe(true);
    expect(isBackRoute(pipeline, "g", route("Skip", "r"))).toBe(false);
    expect(isBackRoute(pipeline, "g", route("", "b"))).toBe(false);
    expect(isBackRoute(pipeline, "r", route("", null))).toBe(false);
  });

  test("a Route reads as its name and target, or as where it goes when unnamed", () => {
    expect(routeWords(pipeline, route("Changes requested", "b"))).toEqual({
      label: "Changes requested",
      targetLabel: "Build",
    });
    expect(routeWords(pipeline, route("", "b"))).toEqual({ label: "Move to Build" });
    expect(routeWords(pipeline, route("", null))).toEqual({ label: "Finish" });
    expect(routeWords(pipeline, route("Ship it", null))).toEqual({
      label: "Ship it",
      targetLabel: "Done",
    });
  });
});

describe("the Routes an Idea is offered at its Stage (#100)", () => {
  const route = (id: string, name: string, toStageId: string | null) => ({
    id,
    name,
    toStageId,
  });
  const review = {
    ...stage("r", "Review"),
    routes: [
      route("merged", "Merged", "retro"),
      route("build", "Changes requested", "b"),
      route("implement", "Changes requested", "i"),
    ],
  };
  const ids = (routes: { id: string }[]) => routes.map((r) => r.id);

  test("of Routes that share a name, the one whose target is on the Idea's line", () => {
    expect(ids(routesOffered(review, ["g", "i", "r", "retro"]))).toEqual([
      "merged",
      "implement",
    ]);
    expect(ids(routesOffered(review, ["g", "s", "t", "b", "r", "retro"]))).toEqual([
      "merged",
      "build",
    ]);
  });

  test("the first of them when none is on the line, or the Idea is on no line", () => {
    expect(ids(routesOffered(review, ["d", "r", "retro"]))).toEqual(["merged", "build"]);
    expect(ids(routesOffered(review, null))).toEqual(["merged", "build"]);
  });

  test("Routes with their own names, and unnamed ones, are all offered, on the line or off it", () => {
    const grill = {
      ...stage("g", "Grill"),
      routes: [
        route("spec", "", "s"),
        route("map", "Too big: chart a map", "chart"),
        route("prototype", "", "p"),
      ],
    };
    expect(ids(routesOffered(grill, ["g", "s"]))).toEqual(["spec", "map", "prototype"]);
  });
});

describe("where an Idea is, in the words of its sheet's header and its Session's TopBar (ticket 262)", () => {
  const idea = (stageId: string | null, doneAt: number | null = null) =>
    ({ stageId, doneAt }) as Pick<Idea, "stageId" | "doneAt">;

  test("at a Stage, its name and 'stage', then the Workspace", () => {
    expect(ideaWhere(stages, idea("r"), "alpha")).toBe("Review stage · alpha");
  });

  test("in the Idea queue or Done, says so", () => {
    expect(ideaWhere(stages, idea(null), "alpha")).toBe("In the Idea queue · alpha");
    expect(ideaWhere(stages, idea("b", 1), "alpha")).toBe("Done · alpha");
  });
});
