import { describe, expect, test } from "vitest";
import type { Idea, Move, Stage } from "../src/shared/api.ts";
import {
  ideaWhere,
  moveLabel,
  routeLayout,
  routesOffered,
  routesOnSheet,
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
    reason: "",
    suggested: false,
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
    reason: "",
    suggested: false,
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

describe("The Moves' layout (#895, ADR 0072)", () => {
  const route = (name: string, suggested = false) => ({ name, suggested });

  test("a suggested Route makes the layout suggest, with it first and the rest in order", () => {
    expect(
      routeLayout([route("Tickets"), route("Grill"), route("Wayfind", true)]),
    ).toEqual({
      kind: "suggest",
      routes: [route("Wayfind", true), route("Tickets"), route("Grill")],
    });
    expect(routeLayout([route("Tickets", true), route("Grill")]).routes[0]).toEqual(
      route("Tickets", true),
    );
  });

  test("two or more Routes and none suggested are a fork, in order", () => {
    const routes = [
      route("Spec"),
      route("Prototype"),
      route("Chart"),
      route("Implement"),
    ];
    expect(routeLayout(routes)).toEqual({ kind: "fork", routes });
    expect(routeLayout(routes.slice(0, 2)).kind).toBe("fork");
  });

  test("one Route, not suggested, is single; so is none", () => {
    expect(routeLayout([route("Retro")])).toEqual({
      kind: "single",
      routes: [route("Retro")],
    });
    expect(routeLayout([])).toEqual({ kind: "single", routes: [] });
    // One suggested Route alone still suggests.
    expect(routeLayout([route("Done", true)]).kind).toBe("suggest");
  });

  test("one optional Route, as into Retro, is optional: never the sheet's default (#892)", () => {
    const retro = { name: "Retro", optional: true };
    expect(routeLayout([retro])).toEqual({ kind: "optional", routes: [retro] });
    // Beside another, it is one option of a fork, or the outline one under a suggestion.
    expect(routeLayout([retro, route("Done")]).kind).toBe("fork");
    expect(routeLayout([retro, route("Done", true)]).routes[1]).toEqual(retro);
  });
});

describe("How many of a Stage's Routes the sheet shows (#896, ADR 0072)", () => {
  const route = (name: string, suggested = false) => ({ name, suggested });
  const names = (routes: { name: string }[]) => routes.map((each) => each.name);

  test("a fork shows up to five options; a sixth and on go to Move to", () => {
    const six = ["Spec", "Prototype", "Chart", "Implement", "Research", "Decide"].map(
      (n) => route(n),
    );
    const { shown, rest } = routesOnSheet(routeLayout(six));
    expect(names(shown)).toEqual(["Spec", "Prototype", "Chart", "Implement", "Research"]);
    expect(names(rest)).toEqual(["Decide"]);
    expect(routesOnSheet(routeLayout(six.slice(0, 4))).rest).toEqual([]);
  });

  test("a suggested or single Route shows two Buttons at most; the rest go to Move to", () => {
    const { shown, rest } = routesOnSheet(
      routeLayout([route("Tickets"), route("Grill"), route("Wayfind", true)]),
    );
    expect(names(shown)).toEqual(["Wayfind", "Tickets"]);
    expect(names(rest)).toEqual(["Grill"]);
    expect(names(routesOnSheet(routeLayout([route("Retro")])).shown)).toEqual(["Retro"]);
  });
});
