/**
 * The Pipeline: the Stages an Idea moves through after it leaves the Idea queue. Stages and
 * their Prompts are global (VISION.md). The defaults follow Matt Pocock's full AI-DLC (#74):
 * grill the idea, detour through a map or a prototype when it needs one, turn it into a spec,
 * cut tickets, implement them, review the PR and look back.
 */
import type { LaunchOptions } from "./launch-options.ts";

/**
 * Whether opening a Stage's Session starts a new Claude conversation, or carries on the
 * Idea's last one. `continue` is for Stages that build on what was just said: `/to-spec`
 * turns the current conversation into a spec, so it has to run in the grilling conversation.
 */
export const SESSION_POLICIES = ["fresh", "continue"] as const;
export type SessionPolicy = (typeof SESSION_POLICIES)[number];

/** Whether `value` is one of the Session policies. */
export function isSessionPolicy(value: unknown): value is SessionPolicy {
  return (SESSION_POLICIES as readonly unknown[]).includes(value);
}

export interface StageDefinition {
  name: string;
  /** The Prompt template. `{{title}}`, `{{notes}}` and `{{issue}}` are filled from the Idea. */
  prompt: string;
  policy: SessionPolicy;
  launch: LaunchOptions;
}

const OPUS_HIGH: LaunchOptions = { model: "opus", effort: "high", advisor: "off" };
const BUILDER: LaunchOptions = { model: "sonnet", effort: "high", advisor: "opus" };

/** The Spec Stage writes into the Idea's Issue rather than opening another (ADR-0005). */
export const SPEC_PROMPT =
  "/to-spec\n\nWrite the spec into {{issue}}: edit that Issue rather than opening a new one.";
/** The Tickets Stage hangs its tickets off the Idea's Issue (ADR-0005). */
export const TICKETS_PROMPT =
  "/to-tickets {{issue}}\n\nOpen the tickets as sub-issues of {{issue}}.";

/**
 * The first install's Pipeline and routes, kept as they were so that older installs migrate
 * the same way whatever the defaults become (#83). Not offered anywhere else.
 */
export const FIRST_STAGES: readonly StageDefinition[] = [
  {
    name: "Grill",
    prompt:
      "/grill-with-docs\n\nGrill me on this idea until we share a clear picture of it.\n\nIdea: {{title}}\n\n{{notes}}",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
  { name: "Spec", prompt: SPEC_PROMPT, policy: "continue", launch: OPUS_HIGH },
  { name: "Tickets", prompt: TICKETS_PROMPT, policy: "continue", launch: OPUS_HIGH },
  {
    name: "Build",
    prompt: "/implement-spec {{issue}}\n\nIdea: {{title}}",
    policy: "fresh",
    launch: BUILDER,
  },
  {
    name: "Review",
    prompt: "/code-review\n\nReview the work for: {{title}} {{issue}}",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
];

/** A default route, by the names of the Stages it joins. `to` null finishes the Idea. */
export interface RouteDefinition {
  name: string;
  to: string | null;
}

/** The first install's routes (#61), by Stage name. See FIRST_STAGES. */
export const FIRST_ROUTES: ReadonlyMap<string, readonly RouteDefinition[]> = new Map<
  string,
  readonly RouteDefinition[]
>([
  [
    "Grill",
    [
      { name: "", to: "Spec" },
      { name: "Small fix: skip the spec", to: "Build" },
    ],
  ],
  [
    "Spec",
    [
      { name: "", to: "Tickets" },
      { name: "Needs more grilling", to: "Grill" },
    ],
  ],
  ["Tickets", [{ name: "", to: "Build" }]],
  ["Build", [{ name: "", to: "Review" }]],
  [
    "Review",
    [
      { name: "", to: null },
      { name: "Changes requested", to: "Build" },
    ],
  ],
]);

/** A first-install definition that the defaults keep as it was, by its Stage's name. */
function kept<T>(definitions: ReadonlyMap<string, T>, name: string): T {
  const found = definitions.get(name);
  if (found === undefined) throw new Error(`No first-install ${name}`);
  return found;
}

const FIRST_BY_NAME = new Map(FIRST_STAGES.map((s) => [s.name, s]));

/**
 * The Stages a new install starts with: Matt Pocock's full AI-DLC (#74). Grill, Spec and
 * Tickets share one conversation; Wayfind and Prototype are detours for big or unclear
 * Ideas; Build implements the tickets test-first; Review is the owner's own look at the PR;
 * Retro looks back in the Session it reviews. Diagnose is where a bug starts. Changing them
 * later is done in Settings.
 */
export const DEFAULT_STAGES: readonly StageDefinition[] = [
  kept(FIRST_BY_NAME, "Grill"),
  {
    name: "Wayfind",
    prompt:
      "/wayfinder {{issue}}\n\nChart the map for this Idea, or resolve its next ticket.\n\nIdea: {{title}}\n\n{{notes}}",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
  {
    name: "Prototype",
    prompt:
      "/prototype\n\nIdea: {{title}} {{issue}}\n\n{{notes}}\n\nWrite the verdict to {{issue}} and keep the prototype's code on a prototype/ branch, out of main.",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
  kept(FIRST_BY_NAME, "Spec"),
  kept(FIRST_BY_NAME, "Tickets"),
  kept(FIRST_BY_NAME, "Build"),
  {
    name: "Review",
    prompt:
      "Walk me through the pull request for {{title}} {{issue}} and what the code review found. Fix what I ask for, then write the PR body with /pr.",
    policy: "continue",
    launch: OPUS_HIGH,
  },
  {
    name: "Retro",
    prompt: "/retro\n\nLook back on the work for {{title}} {{issue}}.",
    policy: "continue",
    launch: OPUS_HIGH,
  },
  {
    name: "Diagnose",
    prompt: "/diagnosing-bugs\n\nBug: {{title}} {{issue}}\n\n{{notes}}",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
];

/** The routes each default Stage starts with, by its name (#74). */
export const DEFAULT_ROUTES: ReadonlyMap<string, readonly RouteDefinition[]> = new Map<
  string,
  readonly RouteDefinition[]
>([
  [
    "Grill",
    [
      { name: "", to: "Spec" },
      { name: "Needs a prototype", to: "Prototype" },
      { name: "Too big: chart a map", to: "Wayfind" },
      { name: "Small: build it now", to: "Build" },
    ],
  ],
  [
    "Wayfind",
    [
      { name: "Way is clear", to: "Spec" },
      { name: "Turned out small", to: "Build" },
    ],
  ],
  ["Prototype", [{ name: "Answered", to: "Grill" }]],
  ["Spec", kept(FIRST_ROUTES, "Spec")],
  ["Tickets", kept(FIRST_ROUTES, "Tickets")],
  ["Build", kept(FIRST_ROUTES, "Build")],
  [
    "Review",
    [
      { name: "Merged", to: "Retro" },
      { name: "Changes requested", to: "Build" },
    ],
  ],
  ["Retro", [{ name: "", to: null }]],
  [
    "Diagnose",
    [
      { name: "Fixed", to: "Review" },
      { name: "Needs a bigger change", to: "Grill" },
    ],
  ],
]);

/** What a Prompt template is filled with. */
export interface PromptContext {
  title: string;
  notes: string;
  issue: string;
}

/**
 * Fills a Prompt template. Unknown placeholders are left as written, so a typo shows in the
 * Prompt the owner reviews before firing it. Lines left blank by an empty value collapse, and
 * the result is trimmed.
 */
export function renderPrompt(template: string, context: PromptContext): string {
  const filled = template.replace(
    /\{\{\s*(title|notes|issue)\s*\}\}/g,
    (_, key: string) => context[key as keyof PromptContext].trim(),
  );
  return filled
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
