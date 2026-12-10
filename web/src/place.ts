/**
 * Where an Idea is: in the Idea queue, at a Stage, or Done. Pickers list all three side by
 * side, so the queue and Done each have a value that no Stage id can take.
 */
import type { Idea, Move, Stage } from "../../src/shared/api.ts";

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
export function isQueued(idea: Idea): boolean {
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

/** A Move as the History shows it: "Review → Build", with the route's name when it had one. */
export function moveLabel(stages: Stage[], move: Move): string {
  const from = placeLabel(stages, move.fromStageId, move.fromDone);
  const to = placeLabel(stages, move.toStageId, move.toDone);
  return move.routeName ? `${from} → ${to}: ${move.routeName}` : `${from} → ${to}`;
}

/** How a Route without a name reads: "Finish" for one to Done, else "Move to" its Stage. */
export function unnamedRouteLabel(stages: Stage[], toStageId: string | null): string {
  return toStageId === null ? "Finish" : `Move to ${placeLabel(stages, toStageId)}`;
}
