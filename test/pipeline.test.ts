import { expect, test } from "vitest";
import { effectiveLaunchOptions, launchFlags } from "../src/shared/launch-options.ts";
import { DEFAULT_ROUTES, DEFAULT_STAGES, renderPrompt } from "../src/shared/pipeline.ts";

test("the default Pipeline has no Done Stage: Done is a state of an Idea (ADR-0007)", () => {
  expect(DEFAULT_STAGES.map((s) => s.name)).toEqual([
    "Grill",
    "Wayfind",
    "Prototype",
    "Spec",
    "Tickets",
    "Build",
    "Review",
    "Retro",
    "Diagnose",
  ]);
});

const defaultStage = (name: string) => {
  const found = DEFAULT_STAGES.find((s) => s.name === name);
  if (!found) throw new Error(`No default ${name}`);
  return found;
};

test("the default Pipeline follows Matt Pocock's full AI-DLC (#74)", () => {
  expect(defaultStage("Wayfind")).toMatchObject({ policy: "fresh" });
  expect(defaultStage("Wayfind").prompt).toMatch(/^\/wayfinder \{\{issue\}\}/);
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

test("each default Stage offers #74's Routes, and every one goes to a default Stage", () => {
  const shape = Object.fromEntries(
    [...DEFAULT_ROUTES].map(([stage, routes]) => [
      stage,
      routes.map((r) => (r.name ? `${r.name} → ` : "→ ") + (r.to ?? "Done")),
    ]),
  );
  expect(shape).toEqual({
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
