import { describe, expect, it, test } from "vitest";
import { effectiveLaunchOptions, launchFlags } from "../src/shared/launch-options.ts";
import {
  AI_DLC_ROUTES,
  DEFAULT_FLOWS,
  DEFAULT_ROUTES,
  DEFAULT_STAGES,
  MATT_FLOWS,
  MATT_FLOWS_ROUTES,
  MATT_FLOWS_STAGES,
  type RouteDefinition,
  renderPrompt,
} from "../src/shared/pipeline.ts";

test("the default Stages have no Done Stage: Done is a state of an Idea (ADR-0007)", () => {
  expect(DEFAULT_STAGES.map((s) => s.name)).toEqual([
    "Grill",
    "Chart",
    "Wayfind",
    "Prototype",
    "Research",
    "Decide",
    "Spec",
    "Tickets",
    "Build",
    "Implement",
    "Review",
    "Retro",
    "Triage",
    "Diagnose",
  ]);
});

test("the default Flows are Matt Pocock's flows over shared Stages, each with its colour (#98, #100)", () => {
  expect(DEFAULT_FLOWS.map((f) => [f.name, f.color, f.stages.join(" → ")])).toEqual([
    ["Grill", "blue", "Grill → Spec → Tickets → Build → Review → Retro"],
    // ask-matt's main flow when the work isn't multi-session: "/implement right here".
    ["Small", "sky", "Grill → Implement → Review → Retro"],
    ["Wayfinder", "purple", "Chart → Wayfind → Spec → Tickets → Build → Review → Retro"],
    // ask-matt: triage "produces agent-ready issues, which /implement later picks up".
    ["Triage", "amber", "Triage → Implement → Review → Retro"],
    ["Diagnose", "red", "Diagnose → Review → Retro"],
    ["Prototype", "green", "Prototype"],
    ["Research", "teal", "Research"],
    ["Decide", "pink", "Decide"],
  ]);
});

test("every default Stage is on a Flow, and every Flow Stage is a default Stage", () => {
  const onFlows = new Set(DEFAULT_FLOWS.flatMap((f) => f.stages));
  expect([...onFlows].sort()).toEqual(DEFAULT_STAGES.map((s) => s.name).sort());
});

const defaultStage = (name: string) => {
  const found = DEFAULT_STAGES.find((s) => s.name === name);
  if (!found) throw new Error(`No default ${name}`);
  return found;
};

test("the default Pipeline follows Matt Pocock's full AI-DLC (#74)", () => {
  expect(defaultStage("Wayfind")).toMatchObject({ policy: "fresh" });
  expect(defaultStage("Wayfind").prompt).toMatch(/^\/wayfinder \{\{issue\}\}/);
  expect(defaultStage("Wayfind").prompt).toContain("next ticket");
  expect(defaultStage("Prototype")).toMatchObject({ policy: "fresh" });
  expect(defaultStage("Prototype").prompt).toMatch(/^\/prototype\n/);
  expect(defaultStage("Prototype").prompt).toContain("prototype/ branch");
  expect(defaultStage("Build")).toMatchObject({
    policy: "fresh",
    launch: { model: "sonnet", effort: "high", advisor: "opus" },
  });
  // Build already runs the code review; Review is the owner's own look at the PR.
  expect(defaultStage("Review")).toMatchObject({ policy: "continue" });
  expect(defaultStage("Review").prompt).not.toContain("/code-review");
  expect(defaultStage("Review").prompt).toContain("/pr");
  expect(defaultStage("Retro")).toMatchObject({ policy: "continue" });
  expect(defaultStage("Retro").prompt).toMatch(/^\/retro/);
  expect(defaultStage("Diagnose")).toMatchObject({ policy: "fresh" });
  expect(defaultStage("Diagnose").prompt).toMatch(/^\/diagnosing-bugs\n/);
});

test("in the Grill Flow, Grill, Spec and Tickets carry on one conversation; building starts fresh", () => {
  for (const name of ["Grill", "Spec", "Tickets"])
    expect([name, defaultStage(name).policy]).toEqual([name, "continue"]);
  expect(defaultStage("Build")).toMatchObject({ policy: "fresh" });
  expect(defaultStage("Build").prompt).toMatch(/^\/implement-spec /);
});

test("Implement runs /implement for work with no tickets, fresh, launched as Build is (#100)", () => {
  expect(defaultStage("Implement").prompt).toMatch(/^\/implement \{\{issue\}\}/);
  expect(defaultStage("Implement")).toMatchObject({
    policy: "fresh",
    launch: defaultStage("Build").launch,
  });
});

test("every Stage that grills uses grill-with-docs, in every Flow", () => {
  const grilling = DEFAULT_STAGES.filter((s) =>
    /grill/i.test(s.prompt.split("\n")[0] ?? ""),
  );
  expect(grilling.map((s) => s.name)).toEqual(["Grill", "Decide"]);
  for (const stage of grilling) expect(stage.prompt).toMatch(/^\/grill-with-docs/);
});

test("back on Grill, the grilling is told to read what came back on the Issue; other Stages type their Prompt again (#101)", () => {
  const grill = defaultStage("Grill");
  expect(grill.returnPrompt).toMatch(/^\/grill-with-docs\n/);
  expect(grill.returnPrompt).toContain("{{issue}}");
  expect(grill.returnPrompt).toContain("{{title}}");
  expect(
    DEFAULT_STAGES.filter((s) => (s.returnPrompt ?? "") !== "").map((s) => s.name),
  ).toEqual(["Grill"]);
});

test("Decide grills one wayfinder decision and ends when it's made", () => {
  expect(defaultStage("Decide")).toMatchObject({ policy: "fresh" });
  expect(defaultStage("Decide").prompt).toContain("one decision");
  expect(defaultStage("Decide").prompt).toContain("{{issue}}");
});

test("the Flows' new Stages run Matt Pocock's skills for them (#99)", () => {
  expect(defaultStage("Chart")).toMatchObject({ policy: "fresh" });
  expect(defaultStage("Chart").prompt).toMatch(/^\/wayfinder \{\{issue\}\}/);
  expect(defaultStage("Chart").prompt).toContain("Chart the map");
  expect(defaultStage("Triage")).toMatchObject({ policy: "fresh" });
  expect(defaultStage("Triage").prompt).toMatch(/^\/triage \{\{issue\}\}/);
  expect(defaultStage("Research")).toMatchObject({ policy: "fresh" });
  expect(defaultStage("Research").prompt).toMatch(/^\/research\n/);
});

/** Each Stage's routes in words: "name → target", the name left out when it has none. */
function shapeOf(routes: ReadonlyMap<string, readonly RouteDefinition[]>) {
  return Object.fromEntries(
    [...routes].map(([stage, list]) => [
      stage,
      list.map((r) => (r.name ? `${r.name} → ` : "→ ") + (r.to ?? "Done")),
    ]),
  );
}

test("each default Stage offers the Flows' Routes (#99)", () => {
  expect(shapeOf(DEFAULT_ROUTES)).toEqual({
    Grill: [
      "→ Spec",
      "Needs a prototype → Prototype",
      "Too big: chart a map → Chart",
      "Small: build it now → Implement",
    ],
    Chart: ["→ Wayfind", "No fog: grill it → Grill"],
    Wayfind: ["Way is clear → Spec", "Turned out small → Implement"],
    Prototype: ["Answered → Grill"],
    Research: ["→ Done"],
    Decide: ["Decided → Done"],
    Spec: ["→ Tickets", "Needs more grilling → Grill"],
    Tickets: ["→ Build"],
    Build: ["→ Review"],
    Implement: ["→ Review"],
    // Back to where the build ran: the Idea is offered the one on its line.
    Review: [
      "Merged → Retro",
      "Changes requested → Build",
      "Changes requested → Implement",
    ],
    Retro: ["→ Done"],
    Triage: ["Ready for an agent → Implement", "Won't fix → Done"],
    Diagnose: ["Fixed → Review", "Needs a bigger change → Grill"],
  });
});

test("#99's Stages, Routes and Flows stay as the Flows upgrade drew them (ADR 0010)", () => {
  expect(MATT_FLOWS_STAGES.map((s) => s.name)).not.toContain("Implement");
  expect(MATT_FLOWS.map((f) => [f.name, f.stages.join(" → ")])).toEqual([
    ["Grill", "Grill → Spec → Tickets → Build → Review → Retro"],
    ["Wayfinder", "Chart → Wayfind → Spec → Tickets → Build → Review → Retro"],
    ["Triage", "Triage → Build → Review → Retro"],
    ["Diagnose", "Diagnose → Review → Retro"],
    ["Prototype", "Prototype"],
    ["Research", "Research"],
    ["Decide", "Decide"],
  ]);
  expect(shapeOf(MATT_FLOWS_ROUTES)).toMatchObject({
    Grill: [
      "→ Spec",
      "Needs a prototype → Prototype",
      "Too big: chart a map → Chart",
      "Small: build it now → Build",
    ],
    Wayfind: ["Way is clear → Spec", "Turned out small → Build"],
    Review: ["Merged → Retro", "Changes requested → Build"],
    Triage: ["Ready for an agent → Build", "Won't fix → Done"],
  });
});

test("#74's Routes stay as the AI-DLC upgrade left them", () => {
  expect(shapeOf(AI_DLC_ROUTES)).toEqual({
    Grill: [
      "→ Spec",
      "Needs a prototype → Prototype",
      "Too big: chart a map → Wayfind",
      "Small: build it now → Build",
    ],
    Wayfind: ["Way is clear → Spec", "Turned out small → Build"],
    Prototype: ["Answered → Grill"],
    Spec: ["→ Tickets", "Needs more grilling → Grill"],
    Tickets: ["→ Build"],
    Build: ["→ Review"],
    Review: ["Merged → Retro", "Changes requested → Build"],
    Retro: ["→ Done"],
    Diagnose: ["Fixed → Review", "Needs a bigger change → Grill"],
  });
});

test("a Prompt template is filled from the Idea", () => {
  expect(
    renderPrompt("/to-tickets {{issue}}\n\nIdea: {{ title }}\n\n{{notes}}", {
      title: "Dark mode",
      notes: "Follow the system setting",
      issue: "#12",
    }),
  ).toBe("/to-tickets #12\n\nIdea: Dark mode\n\nFollow the system setting");
});

test("empty values leave no gaps, and unknown placeholders stay as written", () => {
  expect(
    renderPrompt("/implement-spec {{issue}}\n\n\n{{notes}}\n\nIdea: {{title}} {{who}}", {
      title: "Dark mode",
      notes: "",
      issue: "",
    }),
  ).toBe("/implement-spec\n\nIdea: Dark mode {{who}}");
});

test("a Workspace override wins over the Stage's Launch options, option by option", () => {
  expect(
    effectiveLaunchOptions(
      { model: "sonnet", effort: "high", advisor: "opus" },
      { model: "opus" },
    ),
  ).toEqual({ model: "opus", effort: "high", advisor: "opus" });
});

test("default and off pass no flag", () => {
  expect(launchFlags({ model: "default", effort: "max", advisor: "off" })).toEqual([
    "--effort",
    "max",
  ]);
  expect(launchFlags({ model: "fable", effort: "default", advisor: "opus" })).toEqual([
    "--model",
    "fable",
    "--advisor",
    "opus",
  ]);
});

test("the default Spec and Tickets Prompts work in the Idea's Issue", () => {
  const prompt = (name: string) => DEFAULT_STAGES.find((s) => s.name === name)?.prompt;
  expect(prompt("Spec")).toMatch(/^\/to-spec\n/);
  expect(prompt("Spec")).toContain("Write the spec into {{issue}}");
  expect(prompt("Tickets")).toMatch(/^\/to-tickets \{\{issue\}\}\n/);
  expect(prompt("Tickets")).toContain("sub-issues of {{issue}}");
});

describe("the owner's models for the default Stages", () => {
  const stage = (name: string) => {
    const found = DEFAULT_STAGES.find((each) => each.name === name);
    if (!found) throw new Error(`no ${name} Stage`);
    return found;
  };

  it("implements and implement-specs run in a fresh Sonnet Session with an Opus advisor", () => {
    for (const name of ["Build", "Implement"]) {
      expect(stage(name).policy, name).toBe("fresh");
      expect(stage(name).launch, name).toMatchObject({
        model: "sonnet",
        advisor: "opus",
      });
    }
  });

  it("grills and wayfinders run in Opus Sessions", () => {
    for (const name of ["Grill", "Decide", "Chart", "Wayfind"]) {
      expect(stage(name).launch.model, name).toBe("opus");
    }
  });
});
