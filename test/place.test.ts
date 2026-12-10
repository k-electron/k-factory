import { expect, test } from "vitest";
import type { Move, Stage } from "../src/shared/api.ts";
import { moveLabel } from "../web/src/place.ts";

const stage = (id: string, name: string): Stage => ({
  id,
  name,
  prompt: "",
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
  createdAt: 0,
  ...change,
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
