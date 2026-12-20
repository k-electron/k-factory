/**
 * Where an Idea is: in the Idea queue, at a Stage, or Done. Pickers list all three side by
 * side, so the queue and Done each have a value that no Stage id can take.
 */
import type { Idea, Move, Route, Stage } from "../../src/shared/api.ts";

/** The value that stands for the Idea queue wherever a picker lists it beside the Stages. */
export const IDEA_QUEUE = "__queue";
/** The value that stands for Done wherever a picker lists it beside the Stages. */
export const DONE = "__done";

/** The Stage id a picker's value stands for: null for the Idea queue. */
export function toStageId(value: string): string | null {
  return value === IDEA_QUEUE ? null : value;
}

/** The picker value for where a Route goes: a Stage id, or DONE. */
export function routeTargetValue(toStageId: string | null): string {
  return toStageId ?? DONE;
}

/** Where a picker value sends a Route: a Stage id, or null for Done. */
export function routeTargetOf(value: string): string | null {
  return value === DONE ? null : value;
}

/** The picker value for where the Idea is now. */
export function pickerValueOf(idea: Idea): string {
  if (idea.doneAt !== null) return DONE;
  return idea.stageId ?? IDEA_QUEUE;
}

/** Whether the Idea waits in the Idea queue: it has no Stage and isn't Done. */
export function isQueued(idea: Pick<Idea, "stageId" | "doneAt">): boolean {
  return idea.stageId === null && idea.doneAt === null;
}

/** A place in words, as the History shows it: Done, the Idea queue, or a Stage's name. */
export function placeLabel(
  stages: Stage[],
  stageId: string | null,
  done = false,
): string {
  if (done) return "Done";
  if (stageId === null) return "Idea queue";
  return stages.find((s) => s.id === stageId)?.name ?? "A removed Stage";
}

/**
 * Where an Idea is and whose it is, as its sheet's header and its Session's TopBar both say it
 * (ticket 262), so the thread reads the same: "Retro stage · alpha", "In the Idea queue · alpha"
 * or "Done · alpha".
 */
export function ideaWhere(
  stages: readonly Stage[],
  idea: Pick<Idea, "stageId" | "doneAt">,
  workspaceName: string,
): string {
  const stage = stages.find((each) => each.id === idea.stageId);
  const where =
    idea.doneAt !== null ? "Done" : stage ? `${stage.name} stage` : "In the Idea queue";
  return `${where} · ${workspaceName}`;
}

/**
 * The Flow an Idea's chip shows, its dot and its sheet's wash: none while it waits in the Idea
 * queue or is Done (ticket 243), and none if its Flow has gone.
 */
export function ideaFlow<F extends { id: string }>(
  idea: Pick<Idea, "stageId" | "doneAt" | "flowId">,
  flows: readonly F[],
): F | undefined {
  if (isQueued(idea) || idea.doneAt !== null) return undefined;
  return flows.find((each) => each.id === idea.flowId);
}

/** A stop read aloud while a chip is dragged (#97): a Stage's name, Done, or the Idea queue. */
export function spokenStop(stages: Stage[], stop: string): string {
  if (stop === DONE) return "Done";
  if (stop === IDEA_QUEUE) return "the Idea queue";
  return placeLabel(stages, stop);
}

/** A Move as the History shows it: "Spec → Grill", with the route's name when it had one. */
export function moveLabel(stages: Stage[], move: Move): string {
  const from = placeLabel(stages, move.fromStageId, move.fromDone);
  const to = placeLabel(stages, move.toStageId, move.toDone);
  const why = move.notPlanned ? "Not planned" : move.routeName;
  return why ? `${from} → ${to}: ${why}` : `${from} → ${to}`;
}

/** How a Route without a name reads: "Finish" for one to Done, else "Move to" its Stage. */
export function unnamedRouteLabel(stages: Stage[], toStageId: string | null): string {
  return toStageId === null ? "Finish" : `Move to ${placeLabel(stages, toStageId)}`;
}

/** How a Route reads: its name and, quieter, where it goes; or only where it goes when unnamed. */
export interface RouteWords {
  label: string;
  /** Where a named Route goes; undefined when the label already says it. */
  targetLabel?: string;
}

/** The words for a Route, the same on the board, the Idea's sheet and its card. */
export function routeWords(stages: Stage[], route: Route): RouteWords {
  if (!route.name) return { label: unnamedRouteLabel(stages, route.toStageId) };
  return {
    label: route.name,
    targetLabel: placeLabel(stages, route.toStageId, route.toStageId === null),
  };
}

/**
 * The Routes an Idea at `stage` is offered (issue 100): every Route, except that of Routes sharing a
 * name, only the one whose target is on the Idea's Flow (`flowStageIds`; Done is on every
 * Flow), or the first of them when none is or the Idea is on no Flow. Unnamed Routes read as
 * their targets, so each stands alone.
 */
export function routesOffered(
  stage: Stage,
  flowStageIds: readonly string[] | null,
): Route[] {
  const onFlow = (route: Route) =>
    route.toStageId === null || (flowStageIds?.includes(route.toStageId) ?? false);
  const chosen = new Map<string, Route>();
  for (const route of stage.routes) {
    if (!route.name) continue;
    const held = chosen.get(route.name);
    if (held === undefined || (!onFlow(held) && onFlow(route)))
      chosen.set(route.name, route);
  }
  return stage.routes.filter((route) => !route.name || chosen.get(route.name) === route);
}

/**
 * How a Stage's offered Routes show (ADR 0072), for the sheet and Move to alike: `suggest` when
 * one is suggested, it first and the rest in order; `fork` when two or more are and none is
 * suggested, in order, for the Owner to pick; `single` for one, or none, not suggested; and
 * `optional` for one optional Route (into Retro, issue 892), which is never the sheet's default.
 */
export type RouteLayout<R> = {
  kind: "suggest" | "fork" | "single" | "optional";
  routes: R[];
};

/** The layout of `routes`, a Stage's offered Routes in order (ADR 0072). */
export function routeLayout<R extends { suggested?: boolean; optional?: boolean }>(
  routes: readonly R[],
): RouteLayout<R> {
  const suggested = routes.find((route) => route.suggested);
  if (suggested)
    return {
      kind: "suggest",
      routes: [suggested, ...routes.filter((route) => route !== suggested)],
    };
  if (routes.length >= 2) return { kind: "fork", routes: [...routes] };
  return { kind: routes[0]?.optional ? "optional" : "single", routes: [...routes] };
}

/**
 * A Route's line on why to take it (ADR 0072): "Suggested: " and its reason on the suggested
 * one, or "Suggested" where it has none; its reason on any other; null without one. The sheet's
 * Buttons and Move to's quiet lines both read it.
 */
export function reasonLine({
  reason,
  suggested,
}: {
  reason?: string;
  suggested?: boolean;
}): string | null {
  if (suggested) return reason ? `Suggested: ${reason}` : "Suggested";
  return reason || null;
}

/** The Routes shown as Buttons where a Stage suggests one or has one (ticket 254). */
export const ROUTE_BUTTONS = 2;
/** The options a fork shows as choice cards, so the Moves stay in the first screen (ticket 896). */
export const FORK_OPTIONS = 5;

/**
 * Which of a layout's Routes the sheet shows and which lead Move to (ADR 0072): two Buttons where
 * a Stage suggests a Route or has one, up to five choice cards at a fork; the rest go to Move to.
 */
export function routesOnSheet<R>({ kind, routes }: RouteLayout<R>): {
  shown: R[];
  rest: R[];
} {
  const count = kind === "fork" ? FORK_OPTIONS : ROUTE_BUTTONS;
  return { shown: routes.slice(0, count), rest: routes.slice(count) };
}
