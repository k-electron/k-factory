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

/** An earlier definition that later defaults keep as it was, by its Stage's name. */
function kept<T>(definitions: ReadonlyMap<string, T>, name: string): T {
  const found = definitions.get(name);
  if (found === undefined) throw new Error(`No ${name} to keep`);
  return found;
}

const FIRST_BY_NAME = new Map(FIRST_STAGES.map((s) => [s.name, s]));

/**
 * The Stages of Matt Pocock's full AI-DLC as #74 set them, which the AI-DLC upgrade (#83)
 * brings every install onto. Grill, Spec and Tickets share one conversation; Wayfind and
 * Prototype are detours for big or unclear Ideas; Build implements the tickets test-first;
 * Review is the owner's own look at the PR; Retro looks back in the Session it reviews.
 * Diagnose is where a bug starts. Frozen: Flows (#99) build on them.
 */
export const AI_DLC_STAGES: readonly StageDefinition[] = [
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

/** The routes of the AI-DLC Stages as #74 set them, by Stage name. Frozen like them. */
export const AI_DLC_ROUTES: ReadonlyMap<string, readonly RouteDefinition[]> = new Map<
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

const AI_DLC_BY_NAME = new Map(AI_DLC_STAGES.map((s) => [s.name, s]));

/**
 * The Stages Matt Pocock's flows (#99) brought every install onto: the AI-DLC Stages, with
 * Wayfind now resolving one ticket of a map, and the Stages his other flows start at (#98):
 * Chart draws a wayfinder map, Triage sorts an Issue someone else opened, Research answers a
 * question, Decide settles one decision of a map. Frozen for migration 7 (ADR 0010).
 */
export const MATT_FLOWS_STAGES: readonly StageDefinition[] = [
  // Grill, Spec and Tickets are one conversation ("Keep steps 1–3 in one unbroken context
  // window", ask-matt); the first Move onto Grill has nothing to carry on, so starts it.
  { ...kept(AI_DLC_BY_NAME, "Grill"), policy: "continue" },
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
  kept(AI_DLC_BY_NAME, "Prototype"),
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
  kept(AI_DLC_BY_NAME, "Spec"),
  kept(AI_DLC_BY_NAME, "Tickets"),
  kept(AI_DLC_BY_NAME, "Build"),
  kept(AI_DLC_BY_NAME, "Review"),
  kept(AI_DLC_BY_NAME, "Retro"),
  {
    name: "Triage",
    prompt: "/triage {{issue}}\n\nIdea: {{title}}\n\n{{notes}}",
    policy: "fresh",
    launch: OPUS_HIGH,
  },
  kept(AI_DLC_BY_NAME, "Diagnose"),
];

/** The routes of #99's Stages, by Stage name. Frozen like them. */
export const MATT_FLOWS_ROUTES: ReadonlyMap<string, readonly RouteDefinition[]> = new Map<
  string,
  readonly RouteDefinition[]
>([
  [
    "Grill",
    [
      { name: "", to: "Spec" },
      { name: "Needs a prototype", to: "Prototype" },
      { name: "Too big: chart a map", to: "Chart" },
      { name: "Small: build it now", to: "Build" },
    ],
  ],
  [
    "Chart",
    [
      { name: "", to: "Wayfind" },
      { name: "No fog: grill it", to: "Grill" },
    ],
  ],
  ["Wayfind", kept(AI_DLC_ROUTES, "Wayfind")],
  ["Prototype", kept(AI_DLC_ROUTES, "Prototype")],
  ["Research", [{ name: "", to: null }]],
  ["Decide", [{ name: "Decided", to: null }]],
  ["Spec", kept(AI_DLC_ROUTES, "Spec")],
  ["Tickets", kept(AI_DLC_ROUTES, "Tickets")],
  ["Build", kept(AI_DLC_ROUTES, "Build")],
  ["Review", kept(AI_DLC_ROUTES, "Review")],
  ["Retro", kept(AI_DLC_ROUTES, "Retro")],
  [
    "Triage",
    [
      { name: "Ready for an agent", to: "Build" },
      { name: "Won't fix", to: null },
    ],
  ],
  ["Diagnose", kept(AI_DLC_ROUTES, "Diagnose")],
]);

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

/** A Flow as defined: its name, colour and Stages in order, by name. */
export interface FlowDefinition {
  name: string;
  color: FlowColor;
  stages: readonly string[];
}

/** The Flows as #99 drew them. Frozen like its Stages. */
export const MATT_FLOWS: readonly FlowDefinition[] = [
  {
    name: "Grill",
    color: "blue",
    stages: ["Grill", "Spec", "Tickets", "Build", "Review", "Retro"],
  },
  {
    name: "Wayfinder",
    color: "purple",
    stages: ["Chart", "Wayfind", "Spec", "Tickets", "Build", "Review", "Retro"],
  },
  { name: "Triage", color: "amber", stages: ["Triage", "Build", "Review", "Retro"] },
  { name: "Diagnose", color: "red", stages: ["Diagnose", "Review", "Retro"] },
  { name: "Prototype", color: "green", stages: ["Prototype"] },
  { name: "Research", color: "teal", stages: ["Research"] },
  { name: "Decide", color: "pink", stages: ["Decide"] },
];

/**
 * The Stage that builds work with no tickets (#100): a triaged Issue, a small grilled Idea, a
 * map that turned out small. `/implement` where Build runs `/implement-spec` on the tickets;
 * fresh, as the owner has every build start.
 */
const IMPLEMENT: StageDefinition = {
  name: "Implement",
  prompt: "/implement {{issue}}\n\nIdea: {{title}}",
  policy: "fresh",
  launch: BUILDER,
};

/**
 * Back on Grill from a detour, the grilling reads what came back on the Idea's Issue, where
 * every detour leaves its answer, rather than starting over (#101, `ask-matt`'s handoff).
 */
const GRILL_RETURN_PROMPT =
  "/grill-with-docs\n\nWe're back on this Idea. Read what's new on {{issue}} since we last talked, such as a prototype's verdict, research findings, a map or a spec draft, then carry on grilling me with it in mind until we share a clear picture of it.\n\nIdea: {{title}}";

/**
 * The Stages a new install starts with: #99's, with Implement after Build (#100) and
 * Grill's Return Prompt (#101).
 * Changing them later is done in Settings.
 */
export const DEFAULT_STAGES: readonly StageDefinition[] = MATT_FLOWS_STAGES.flatMap(
  (stage) => {
    if (stage.name === "Build") return [stage, IMPLEMENT];
    if (stage.name === "Grill") return [{ ...stage, returnPrompt: GRILL_RETURN_PROMPT }];
    return [stage];
  },
);

/** The Routes that carried small work to Build in #99's defaults, and go to Implement now. */
export const SMALL_WORK_ROUTES: readonly { stage: string; name: string }[] = [
  { stage: "Grill", name: "Small: build it now" },
  { stage: "Wayfind", name: "Turned out small" },
  { stage: "Triage", name: "Ready for an agent" },
];

/** `stage`'s Routes as #99 drew them, with its small-work Route sent to Implement. */
function sendToImplement(
  routes: ReadonlyMap<string, readonly RouteDefinition[]>,
  stage: string,
): readonly RouteDefinition[] {
  return kept(routes, stage).map((route) =>
    SMALL_WORK_ROUTES.some((small) => small.stage === stage && small.name === route.name)
      ? { ...route, to: "Implement" }
      : route,
  );
}

/**
 * The routes each default Stage starts with, by its name: #99's, with small work sent to
 * Implement (#100). Review's "Changes requested" goes back to Build or Implement, and the Idea
 * is offered the one on its line.
 */
export const DEFAULT_ROUTES: ReadonlyMap<string, readonly RouteDefinition[]> = new Map([
  ...MATT_FLOWS_ROUTES,
  ["Grill", sendToImplement(MATT_FLOWS_ROUTES, "Grill")],
  ["Wayfind", sendToImplement(MATT_FLOWS_ROUTES, "Wayfind")],
  ["Implement", [{ name: "", to: "Review" }]],
  [
    "Review",
    [
      ...kept(MATT_FLOWS_ROUTES, "Review"),
      { name: "Changes requested", to: "Implement" },
    ],
  ],
  ["Triage", sendToImplement(MATT_FLOWS_ROUTES, "Triage")],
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
export const DEFAULT_FLOWS: readonly FlowDefinition[] = MATT_FLOWS.flatMap((flow) => {
  if (flow.name === "Grill")
    return [
      flow,
      { name: "Small", color: "sky", stages: ["Grill", "Implement", "Review", "Retro"] },
    ];
  if (flow.name === "Triage")
    return [
      { ...flow, stages: flow.stages.map((s) => (s === "Build" ? "Implement" : s)) },
    ];
  return [flow];
});

/** The name of the Stage a Ticket is built at on its own: the Matt Pocock Flows' (ticket 659). */
export const BUILD_STAGE = "Build";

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
