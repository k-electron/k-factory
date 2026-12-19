/**
 * The Pipeline: the Stages an Idea moves through after it leaves the Idea queue. Stages and
 * their Prompts are global (VISION.md). The defaults follow Matt Pocock's full AI-DLC (#74):
 * grill the idea, detour through a map or a prototype when it needs one, turn it into a spec,
 * cut tickets, implement them, review the PR and look back.
 */
import type { SessionOpen } from "./api.ts";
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

/**
 * The open whose Session Continue carries on for Idea `ideaId` (ADR 0006): the newest of its
 * opens at a Stage of its Flow, whose `flowStageIds` they are, so a detour onto another Flow is
 * left behind (#99). With no Flow (null), its newest open anywhere. `opens` come oldest first.
 */
export function openToContinue(
  opens: readonly SessionOpen[],
  ideaId: string,
  flowStageIds: readonly string[] | null,
): SessionOpen | undefined {
  return opens
    .filter((open) => open.ideaId === ideaId)
    .filter((open) => flowStageIds === null || flowStageIds.includes(open.stageId))
    .at(-1);
}

export interface StageDefinition {
  name: string;
  /** The Prompt template. `{{title}}`, `{{notes}}` and `{{issue}}` are filled from the Idea. */
  prompt: string;
  /**
   * The Return Prompt: typed instead of `prompt` when a Continue open carries on a
   * conversation that has already been at this Stage (#101). Empty or left out, the Stage
   * types its Prompt again.
   */
  returnPrompt?: string;
  policy: SessionPolicy;
  launch: LaunchOptions;
}

/*
 * The owner's models (Dec 10): Implement and implement-spec work usually runs in a fresh Sonnet session with Opus as advisor, while grills and wayfinders run in Opus sessions. Claude Code takes
 * the advisor as `--advisor opus` and accepts Opus as Sonnet's advisor.
 */
const OPUS_HIGH: LaunchOptions = { model: "opus", effort: "high", advisor: "off" };
const BUILDER: LaunchOptions = { model: "sonnet", effort: "high", advisor: "opus" };

/** The Spec Stage writes into the Idea's Issue rather than opening another (ADR-0005). */
const SPEC_PROMPT =
  "/to-spec\n\nWrite the spec into {{issue}}: edit that Issue rather than opening a new one.";
/** The Tickets Stage hangs its tickets off the Idea's Issue (ADR-0005). */
const TICKETS_PROMPT =
  "/to-tickets {{issue}}\n\nOpen the tickets as sub-issues of {{issue}}.";

/** The colours a Flow's line and its Ideas' dots can take, as the board names them. */
export const FLOW_COLORS = [
  "blue",
  "sky",
  "purple",
  "amber",
  "red",
  "green",
  "teal",
  "pink",
] as const;
export type FlowColor = (typeof FLOW_COLORS)[number];

/** A default route, by the names of the Stages it joins. `to` null finishes the Idea. */
export interface RouteDefinition {
  name: string;
  to: string | null;
}

/** A Flow as defined: its name, colour, one line on when to pick it, and Stages in order, by name. */
export interface FlowDefinition {
  name: string;
  color: FlowColor;
  description: string;
  stages: readonly string[];
}

/**
 * The Stages a new install starts with: Matt Pocock's full AI-DLC (#74) and his flows' Stages
 * (#99). Grill, Spec and Tickets share one conversation ("Keep steps 1–3 in one unbroken
 * context window", ask-matt), and the first Move onto Grill has nothing to carry on, so starts
 * it; back on Grill from a detour, the grilling reads what came back on the Idea's Issue, where
 * every detour leaves its answer (#101). Chart draws a wayfinder map and Wayfind resolves one
 * of its tickets; Prototype and Research answer a question; Decide settles one decision of a
 * map. Build implements the tickets, and Implement builds work with no tickets (#100): a
 * triaged Issue, a small grilled Idea, a map that turned out small. Review is the Owner's own
 * look at the PR, Retro looks back in the Session it reviews, Triage sorts an Issue someone
 * else opened, and Diagnose is where a bug starts. Changing them later is done in Settings.
 */
export const DEFAULT_STAGES: readonly StageDefinition[] = [
  {
    name: "Grill",
    prompt:
      "/grill-with-docs\n\nGrill me on this idea until we share a clear picture of it.\n\nIdea: {{title}}\n\n{{notes}}",
    returnPrompt:
      "/grill-with-docs\n\nWe're back on this Idea. Read what's new on {{issue}} since we last talked, such as a prototype's verdict, research findings, a map or a spec draft, then carry on grilling me with it in mind until we share a clear picture of it.\n\nIdea: {{title}}",
    policy: "continue",
    launch: OPUS_HIGH,
  },
  {
    name: "Chart",
    prompt:
      "/wayfinder {{issue}}\n\nChart the map for this Idea: the decisions between it and a spec, one ticket each.\n\nIdea: {{title}}\n\n{{notes}}",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
  {
    name: "Wayfind",
    prompt:
      "/wayfinder {{issue}}\n\nResolve the map's next ticket: one decision.\n\nIdea: {{title}}",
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
  {
    name: "Research",
    prompt:
      "/research\n\nQuestion: {{title}} {{issue}}\n\n{{notes}}\n\nLink the findings from {{issue}}.",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
  {
    name: "Decide",
    prompt:
      "/grill-with-docs\n\nGrill me on one decision from the map until it's made, then write the decision and why to {{issue}}.\n\nDecision: {{title}}\n\n{{notes}}",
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
    name: "Implement",
    prompt: "/implement {{issue}}\n\nIdea: {{title}}",
    policy: "fresh",
    launch: BUILDER,
  },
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
    name: "Triage",
    // No {{notes}}: on the Triage Flow they are an Outside Issue's body, someone else's words,
    // and /triage reads the whole Issue itself (#879, #881).
    prompt: "/triage {{issue}}\n\nIdea: {{title}}",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
  {
    name: "Diagnose",
    prompt: "/diagnosing-bugs\n\nBug: {{title}} {{issue}}\n\n{{notes}}",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
];

/**
 * The routes each default Stage starts with, by its name. Small work goes to Implement (#100);
 * Review's "Changes requested" goes back to Build or Implement, and the Idea is offered the one
 * on its line.
 */
export const DEFAULT_ROUTES: ReadonlyMap<string, readonly RouteDefinition[]> = new Map<
  string,
  readonly RouteDefinition[]
>([
  [
    "Grill",
    [
      { name: "", to: "Spec" },
      { name: "Needs a prototype", to: "Prototype" },
      { name: "Too big: chart a map", to: "Chart" },
      { name: "Small: build it now", to: "Implement" },
    ],
  ],
  [
    "Chart",
    [
      { name: "", to: "Wayfind" },
      { name: "No fog: grill it", to: "Grill" },
    ],
  ],
  [
    "Wayfind",
    [
      { name: "Way is clear", to: "Spec" },
      { name: "Turned out small", to: "Implement" },
    ],
  ],
  ["Prototype", [{ name: "Answered", to: "Grill" }]],
  ["Research", [{ name: "", to: null }]],
  ["Decide", [{ name: "Decided", to: null }]],
  [
    "Spec",
    [
      { name: "", to: "Tickets" },
      { name: "Needs more grilling", to: "Grill" },
    ],
  ],
  ["Tickets", [{ name: "", to: "Build" }]],
  ["Build", [{ name: "", to: "Review" }]],
  ["Implement", [{ name: "", to: "Review" }]],
  [
    "Review",
    [
      { name: "Merged", to: "Retro" },
      { name: "Changes requested", to: "Build" },
      { name: "Changes requested", to: "Implement" },
    ],
  ],
  ["Retro", [{ name: "", to: null }]],
  [
    "Triage",
    [
      { name: "Ready for an agent", to: "Implement" },
      { name: "Won't fix", to: null },
    ],
  ],
  [
    "Diagnose",
    [
      { name: "Fixed", to: "Review" },
      { name: "Needs a bigger change", to: "Grill" },
    ],
  ],
]);

/**
 * Matt Pocock's flows (#98), each a line over the shared Stages. Grill is his main flow, and
 * Small its path for work that isn't multi-session ("/implement right here", ask-matt);
 * Wayfinder charts a map for an Idea too big to grill at once; Triage takes an Issue someone
 * else opened, which /implement picks up; Diagnose fixes a bug; Prototype and Research answer
 * one question each, and Decide grills one decision of a wayfinder map, which every grilling
 * Stage does with grill-with-docs. The first Flow with a Stage is the one a Move onto it from
 * elsewhere picks.
 */
export const DEFAULT_FLOWS: readonly FlowDefinition[] = [
  {
    name: "Grill",
    color: "blue",
    description: "Most Ideas: grill, spec, tickets, build, review",
    stages: ["Grill", "Spec", "Tickets", "Build", "Review", "Retro"],
  },
  {
    name: "Small",
    color: "sky",
    description: "Work with no tickets: grill, implement, review",
    stages: ["Grill", "Implement", "Review", "Retro"],
  },
  {
    name: "Wayfinder",
    color: "purple",
    description: "Too big to grill at once: chart a map first",
    stages: ["Chart", "Wayfind", "Spec", "Tickets", "Build", "Review", "Retro"],
  },
  {
    name: "Triage",
    color: "amber",
    description: "An Issue someone else opened: triage, then implement",
    stages: ["Triage", "Implement", "Review", "Retro"],
  },
  {
    name: "Diagnose",
    color: "red",
    description: "A bug: find the cause, fix it, review",
    stages: ["Diagnose", "Review", "Retro"],
  },
  {
    name: "Prototype",
    color: "green",
    description: "A question a quick prototype answers",
    stages: ["Prototype"],
  },
  {
    name: "Research",
    color: "teal",
    description: "A question reading up answers",
    stages: ["Research"],
  },
  {
    name: "Decide",
    color: "pink",
    description: "One decision of a map, grilled on its own",
    stages: ["Decide"],
  },
];

/** The name of the Stage a Ticket is built at on its own: the Matt Pocock Flows' (ticket 659). */
const BUILD_STAGE = "Build";

/**
 * The Stage an Idea's Ticket is built at on its own (ticket 659): the one named Build in the
 * Idea's Flow, or on the Pipeline when it has no Flow; none when there is no such Stage.
 */
export function buildStage<S extends { id: string; name: string }>(
  stages: readonly S[],
  flows: readonly { id: string; stageIds: readonly string[] }[],
  flowId: string | null,
): S | undefined {
  const flow = flowId === null ? undefined : flows.find((each) => each.id === flowId);
  return stages.find(
    (stage) =>
      stage.name === BUILD_STAGE &&
      (flow === undefined || flow.stageIds.includes(stage.id)),
  );
}

/** What a Prompt template is filled with. */
interface PromptContext {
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
