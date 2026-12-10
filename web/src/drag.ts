import type { Idea, Route } from "../../src/shared/api.ts";
import type { BoardLine } from "./metro.ts";
import { DONE, isQueued } from "./place.ts";

/** The Move a drop on a Metro line's stop makes (#96). */
export type Drop =
  | { kind: "route"; route: Route }
  | { kind: "move"; to: string; flowId: string | null }
  | { kind: "finish" };

/**
 * What dropping the Idea on `stop` of `line` does, or null where a drop does nothing. A queued
 * Idea starts the line's Flow at any of its Stages. An Idea on the line takes the Route of its
 * Stage that goes to the stop, else moves there, or is finished at Done; a Done Idea comes back
 * onto its line's Stages. Another line's stops take no drop: a transfer is offered in the sheet.
 */
export function dropOn(idea: Idea, line: BoardLine, stop: string): Drop | null {
  const queued = isQueued(idea);
  if (!queued && idea.flowId !== line.id) return null;
  if (stop === DONE) {
    if (queued || idea.doneAt !== null) return null;
    const finish = routeTo(idea, line, null);
    return finish ? { kind: "route", route: finish } : { kind: "finish" };
  }
  if (idea.doneAt === null && idea.stageId === stop) return null;
  const route = idea.doneAt === null ? routeTo(idea, line, stop) : undefined;
  return route ? { kind: "route", route } : { kind: "move", to: stop, flowId: line.id };
}

/** The Route of the Idea's Stage that goes to `toStageId` (null: Done). */
function routeTo(
  idea: Idea,
  line: BoardLine,
  toStageId: string | null,
): Route | undefined {
  return line.stages
    .find((stage) => stage.id === idea.stageId)
    ?.routes.find((route) => route.toStageId === toStageId);
}
