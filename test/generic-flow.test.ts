/**
 * Ticket 531 (ADR 0057): any project becomes a Workspace with the same flow, so nothing a Stage
 * types or Skills setup writes into a repo names anything of k-factory's own: its principles,
 * Storyboards, design language, UX principles, roadmap and dashboard, its `type:` and `phase:`
 * labels, or k-factory and the Owner by name. k-factory's own rules live in its own repo's
 * AGENTS.md, CLAUDE.md and docs/agents/, which the skills read there and nowhere else.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { SKILLS_SETUP_PROMPT } from "../src/server/sessions.ts";
import { Store } from "../src/server/store.ts";
import { agentsTemplate, TRIAGE_LABELS } from "../src/server/workspace-setup.ts";
import {
  AI_DLC_STAGES,
  DEFAULT_STAGES,
  FIRST_STAGES,
  MATT_FLOWS_STAGES,
  type StageDefinition,
} from "../src/shared/pipeline.ts";

/** What only k-factory's own repo has; any of these in the generic flow is a leak. */
const K_FACTORY_ONLY: readonly RegExp[] = [
  /k-?factory/i,
  /k-electron/i,
  /\bthe owner\b/i,
  /principles/i,
  /storyboard/i,
  /design[ -]language/i,
  /roadmap/i,
  /order\.txt/i,
  /\bvision\.md\b/i,
  /\bprimer\b/i,
  /\b(type|phase):/i,
];

/** The k-factory-only words in `text`, as found. */
function leaks(text: string): string[] {
  return K_FACTORY_ONLY.flatMap((word) => text.match(word)?.[0] ?? []);
}

/** Each text a Stage carries: its name, Prompt and Return Prompt, by where it comes from. */
function stageTexts(
  from: string,
  stages: readonly StageDefinition[],
): [string, string][] {
  return stages.flatMap((stage) => [
    [`${from} ${stage.name}: name`, stage.name],
    [`${from} ${stage.name}: prompt`, stage.prompt],
    [`${from} ${stage.name}: return prompt`, stage.returnPrompt ?? ""],
  ]);
}

/** What a new install's Pipeline holds: every Stage, Route and Flow, as the Store makes them. */
function freshPipeline(): [string, string][] {
  const dir = mkdtempSync(join(tmpdir(), "kf-generic-"));
  const store = new Store(dir);
  try {
    return [
      ...store
        .stages()
        .flatMap((stage): [string, string][] => [
          [`install ${stage.name}: prompt`, stage.prompt],
          [`install ${stage.name}: return prompt`, stage.returnPrompt],
          ...stage.routes.map((route): [string, string] => [
            `install ${stage.name}: route`,
            route.name,
          ]),
        ]),
      ...store.flows().flatMap((flow): [string, string][] => [
        [`install Flow ${flow.name}: name`, flow.name],
        [`install Flow ${flow.name}: description`, flow.description],
      ]),
    ];
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test("the check finds k-factory's own words, so a pass means something", () => {
  expect(leaks("Follow PRINCIPLES.md and the Storyboard, as the Owner asked")).toEqual([
    "the Owner",
    "PRINCIPLES",
    "Storyboard",
  ]);
  expect(leaks("Label it type:ticket and phase:post-handoff")).toEqual(["type:"]);
  expect(leaks("/to-spec\n\nWrite the spec into #41.")).toEqual([]);
});

test("no Stage Prompt, Return Prompt, Route or Flow names anything k-factory-specific", () => {
  const texts = [
    ...stageTexts("defaults", DEFAULT_STAGES),
    ...stageTexts("Matt's flows", MATT_FLOWS_STAGES),
    ...stageTexts("AI-DLC", AI_DLC_STAGES),
    ...stageTexts("first install", FIRST_STAGES),
    ...freshPipeline(),
  ];
  expect(texts.length).toBeGreaterThan(40);
  const found = texts.filter(([, text]) => leaks(text).length > 0);
  expect(found).toEqual([]);
});

test("nothing Skills setup types or writes into a repo names anything k-factory-specific", () => {
  const texts: [string, string][] = [
    ["setup command", SKILLS_SETUP_PROMPT],
    ["AGENTS.md template", agentsTemplate("shop")],
    ...TRIAGE_LABELS.map((label): [string, string] => [
      `label ${label.name}`,
      `${label.name} ${label.description}`,
    ]),
  ];
  const found = texts.filter(([, text]) => leaks(text).length > 0);
  expect(found).toEqual([]);
});

test("Skills setup makes the five canonical triage labels, by the names the skills use", () => {
  expect(TRIAGE_LABELS.map((label) => label.name)).toEqual([
    "needs-triage",
    "needs-info",
    "ready-for-agent",
    "ready-for-human",
    "wontfix",
  ]);
  for (const label of TRIAGE_LABELS) {
    expect(label.color).toMatch(/^[0-9a-f]{6}$/);
    expect(label.description.length).toBeLessThanOrEqual(100); // GitHub's limit
  }
});
