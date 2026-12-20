import { describe, expect, test } from "vitest";
import { moveLine } from "../web/src/sessionPolicy.ts";

/**
 * Issue 896 ("why a step carries on or starts fresh"): under a Route, the line on what the Move
 * does with the conversation says why, from the Stage's policy, by Matt Pocock's phase
 * boundaries: Grill, Spec and Tickets share one conversation, Retro carries on the build it
 * reviews, a build gets a clean window, and so does a Stage that answers one question.
 */
const stage = (name: string, policy: "fresh" | "continue") => ({ name, policy });
const carriesOn = { carriesOn: true, compacts: false };

describe("the line on why a Move carries on or starts fresh (#896)", () => {
  test("onto Spec, Tickets or back to Grill it carries on: the next step needs the conversation", () => {
    for (const name of ["Grill", "Spec", "Tickets"])
      expect(moveLine(stage(name, "continue"), carriesOn)).toBe(
        "Carries on: the next step needs this conversation word for word",
      );
  });

  test("onto Retro it carries on the build it reviews", () => {
    expect(moveLine(stage("Retro", "continue"), carriesOn)).toBe(
      "Carries on: it reviews the build in this conversation",
    );
  });

  test("a build starts fresh, as does a Stage that answers one question", () => {
    for (const name of ["Build", "Implement", "Diagnose", "Triage"])
      expect(moveLine(stage(name, "fresh"), carriesOn)).toBe(
        "Starts fresh: each build gets a clean window",
      );
    for (const name of ["Chart", "Wayfind", "Prototype", "Research", "Decide"])
      expect(moveLine(stage(name, "fresh"), carriesOn)).toBe(
        "Starts fresh: a clean window for one question",
      );
  });

  test("past the context line it says to compact first", () => {
    expect(moveLine(stage("Spec", "continue"), { carriesOn: true, compacts: true })).toBe(
      "Compact first: past your context line: compact before going on",
    );
  });

  test("with nothing to carry on, or onto a Stage of the Owner's own, it says so plainly", () => {
    expect(
      moveLine(stage("Spec", "continue"), { carriesOn: false, compacts: false }),
    ).toBe("Starts fresh: nothing to carry on yet");
    expect(moveLine(stage("Polish", "fresh"), carriesOn)).toBe(
      "Starts fresh: a clean window",
    );
  });

  test("every line fits one line on a 390 px phone", () => {
    const lines = [
      ...["Grill", "Retro"].map((name) => moveLine(stage(name, "continue"), carriesOn)),
      ...["Build", "Chart", "Polish"].map((name) =>
        moveLine(stage(name, "fresh"), carriesOn),
      ),
      moveLine(stage("Spec", "continue"), { carriesOn: true, compacts: true }),
    ];
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(64);
  });
});
