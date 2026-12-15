import { describe, expect, test } from "vitest";
import { movedTo, placesFor } from "../web/src/order.ts";

/**
 * Ticket 264: a Stage's editor puts it in its place in one pick. The places are counted with the
 * Stage already out of the list, so each is named by a neighbour that stays put.
 */
describe("placesFor", () => {
  const names = ["Grill", "Spec", "Tickets", "Build"];

  test("names the first place First, the last Last, and each between by the Stage it follows", () => {
    expect(placesFor(names, 2).map((place) => place.label)).toEqual([
      "First",
      "After Grill",
      "After Spec",
      "Last",
    ]);
  });

  test("leaves the Stage itself out of the names", () => {
    expect(placesFor(names, 0).map((place) => place.label)).toEqual([
      "First",
      "After Spec",
      "After Tickets",
      "Last",
    ]);
  });

  test("each place keeps its index, and Last says what it follows", () => {
    expect(placesFor(names, 1)).toEqual([
      { index: 0, label: "First", after: undefined },
      { index: 1, label: "After Grill", after: "Grill" },
      { index: 2, label: "After Tickets", after: "Tickets" },
      { index: 3, label: "Last", after: "Build" },
    ]);
  });

  test("one Stage has one place, First", () => {
    expect(placesFor(["Grill"], 0)).toEqual([
      { index: 0, label: "First", after: undefined },
    ]);
  });
});

describe("movedTo", () => {
  const order = ["a", "b", "c", "d", "e"];

  test("takes the one at `from` out and puts it in at `to`", () => {
    expect(movedTo(order, 3, 1)).toEqual(["a", "d", "b", "c", "e"]);
    expect(movedTo(order, 0, 4)).toEqual(["b", "c", "d", "e", "a"]);
  });

  test("is undefined when nothing moves or a place is out of the list", () => {
    expect(movedTo(order, 2, 2)).toBeUndefined();
    expect(movedTo(order, -1, 2)).toBeUndefined();
    expect(movedTo(order, 1, 5)).toBeUndefined();
  });
});
