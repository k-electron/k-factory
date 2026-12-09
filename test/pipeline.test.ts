import { expect, test } from "vitest";
import { effectiveLaunchOptions, launchFlags } from "../src/shared/launch-options.ts";
import { DEFAULT_STAGES, renderPrompt } from "../src/shared/pipeline.ts";

test("the default Pipeline has no Done Stage: Done is a state of an Idea (ADR-0007)", () => {
  expect(DEFAULT_STAGES.map((s) => s.name)).toEqual([
    "Grill",
    "Spec",
    "Tickets",
    "Build",
    "Review",
  ]);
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
