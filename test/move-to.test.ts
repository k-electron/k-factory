import { describe, expect, test } from "vitest";
import type { Flow, Idea, Stage } from "../src/shared/api.ts";
import { type MoveToGroup, moveToGroups } from "../web/src/moveTo.ts";
import { DONE, IDEA_QUEUE } from "../web/src/place.ts";

/**
 * Ticket 254 (Storyboard 6, step 2): Move to lists where an Idea can go grouped by its Flow, so a
 * switch of Flow is never a surprise: the Routes past the sheet's two Buttons, the Idea's own
 * Flow's Stops in order, the other Stages naming the Flow a Move puts it on, then the Idea queue
 * and Done.
 */
const stage = (id: string, name = id): Stage => ({
  id,
  name,
  prompt: "",
  returnPrompt: "",
  policy: "fresh",
  launch: { model: "opus", effort: "high", advisor: "off" },
  routes: [],
});
const flow = (id: string, name: string, stageIds: string[]): Flow => ({
  id,
  name,
  color: "blue",
  description: "",
  stageIds,
});

const stages = ["Grill", "Spec", "Build", "Implement", "Review", "Retro"].map((name) =>
  stage(name.toLowerCase(), name),
);
const grill = flow("f-grill", "Grill", ["grill", "spec", "build", "review", "retro"]);
const small = flow("f-small", "Small", ["grill", "implement", "review", "retro"]);
const flows = [grill, small];

const idea = (change: Partial<Idea>): Idea =>
  ({ stageId: "grill", flowId: "f-grill", doneAt: null, ...change }) as Idea;

const none = { routes: [], continues: () => false };

const headings = (groups: MoveToGroup[]) => groups.map((group) => group.heading);
const labels = (group: MoveToGroup | undefined) =>
  group?.items.map((item) => item.label) ?? [];

describe("Move to's groups", () => {
  test("an Idea on Grill: its Flow's Stops in order, then the other Stages, then off the Pipeline", () => {
    const groups = moveToGroups(idea({}), stages, flows, none);
    expect(headings(groups)).toEqual(["On Grill", "Other Flows", undefined]);
    expect(groups[0]?.flow?.name).toBe("Grill");
    expect(labels(groups[0])).toEqual(["Grill", "Spec", "Build", "Review", "Retro"]);
    expect(labels(groups[1])).toEqual(["Implement"]);
    expect(groups[1]?.items[0]?.flow?.name).toBe("Small");
    expect(groups[2]?.items.map((item) => item.value)).toEqual([IDEA_QUEUE, DONE]);
  });

  test("each item says what picking it does", () => {
    const groups = moveToGroups(idea({}), stages, flows, {
      routes: [],
      continues: (stageId) => stageId === "spec",
    });
    const note = (label: string) =>
      groups.flatMap((group) => group.items).find((item) => item.label === label)?.note;
    expect(note("Spec")).toBe("Continues the running Session");
    expect(note("Build")).toBe("Opens a Session");
    expect(note("Implement")).toBe("Opens a Session");
    expect(note("Idea queue")).toBe("Back off the Pipeline");
    expect(note("Done")).toBe("Finishes the Idea");
  });

  test("the Routes past the sheet's Buttons lead, under the Stage they leave", () => {
    const groups = moveToGroups(idea({ stageId: "review" }), stages, flows, {
      routes: [
        { key: "r1", label: "Abandoned", targetLabel: "Done", toStageId: null },
        { key: "r2", label: "Move to Spec", toStageId: "spec" },
      ],
      continues: () => false,
    });
    expect(headings(groups)[0]).toBe("Routes from Review");
    expect(groups[0]?.items.map((item) => [item.kind, item.value, item.note])).toEqual([
      ["route", "r1", "Finishes the Idea"],
      ["route", "r2", "Opens a Session"],
    ]);
  });

  test("a Route's quiet line starts with its reason, and the suggested one's with Suggested (#895)", () => {
    const groups = moveToGroups(idea({ stageId: "review" }), stages, flows, {
      routes: [
        {
          key: "r1",
          label: "Abandoned",
          targetLabel: "Done",
          toStageId: null,
          reason: "Nothing left worth doing",
        },
        {
          key: "r2",
          label: "Move to Spec",
          toStageId: "spec",
          reason: "Cut it into tracer-bullet tickets",
          suggested: true,
        },
        { key: "r3", label: "Move to Build", toStageId: "build", suggested: true },
        { key: "r4", label: "Move to Retro", toStageId: "retro" },
      ],
      continues: () => false,
    });
    expect(groups[0]?.items.map((item) => item.note)).toEqual([
      "Nothing left worth doing. Finishes the Idea",
      "Suggested: Cut it into tracer-bullet tickets. Opens a Session",
      "Suggested. Opens a Session",
      "Opens a Session",
    ]);
  });

  test("a queued Idea, on no Flow: every Stage naming its Flow, the Idea queue, and no Done", () => {
    const groups = moveToGroups(
      idea({ stageId: null, flowId: null }),
      stages,
      flows,
      none,
    );
    expect(headings(groups)).toEqual(["Stages", undefined]);
    expect(labels(groups[0])).toEqual(stages.map((each) => each.name));
    expect(groups[0]?.items.find((item) => item.label === "Implement")?.flow?.name).toBe(
      "Small",
    );
    expect(groups[0]?.items.find((item) => item.label === "Spec")?.flow?.name).toBe(
      "Grill",
    );
    expect(groups[1]?.items.map((item) => item.value)).toEqual([IDEA_QUEUE]);
  });

  test("a Done Idea can come back onto its Flow, and Done is where it is", () => {
    const groups = moveToGroups(
      idea({ stageId: null, doneAt: 1, flowId: "f-grill" }),
      stages,
      flows,
      none,
    );
    expect(headings(groups)).toEqual(["On Grill", "Other Flows", undefined]);
    expect(groups[2]?.items.map((item) => item.value)).toEqual([IDEA_QUEUE, DONE]);
  });

  test("adding a Stage adds one item, to the right group", () => {
    const before = moveToGroups(idea({}), stages, flows, none);
    const loose = moveToGroups(idea({}), [...stages, stage("qa", "QA")], flows, none);
    expect(labels(loose[1])).toEqual([...labels(before[1]), "QA"]);
    expect(loose[1]?.items.at(-1)?.flow).toBeUndefined();
    const onGrill = moveToGroups(
      idea({}),
      [...stages, stage("qa", "QA")],
      [{ ...grill, stageIds: [...grill.stageIds, "qa"] }, small],
      none,
    );
    expect(labels(onGrill[0])).toEqual([...labels(before[0]), "QA"]);
    expect(labels(onGrill[1])).toEqual(labels(before[1]));
  });
});
