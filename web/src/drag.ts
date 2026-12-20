import type { Idea, Route, Stage } from "../../src/shared/api.ts";
import type { BoardLine } from "./metro.ts";
import { DONE, isQueued, placeLabel, type RouteWords, routeWords } from "./place.ts";

/** The Move a drop on a stop makes (#96): `to` null takes the Idea back to the Idea queue. */
export type Drop =
  | { kind: "route"; route: Route }
  | { kind: "move"; to: string | null; flowId: string | null }
  | { kind: "finish" };

/** Where a chip is dropped: a stop of the line with that key, or the Idea queue (`lineKey` null). */
export interface DropTarget {
  lineKey: string | null;
  stop: string;
}

/** How a stop looks while a chip is dragged: lit where the drop would land, dimmed elsewhere. */
export type Reach = "idle" | "reachable" | "out";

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

/** A drop on the Idea queue takes an Idea on the Pipeline, or Done, back off it. */
export function dropOnQueue(idea: Idea): Drop | null {
  return isQueued(idea) ? null : { kind: "move", to: null, flowId: null };
}

/**
 * What the chip in the air says a drop does (#94): the Route's words, "Finish", "Move to Spec",
 * "Start Diagnose" (at a Flow's first Stage, else "at" the Stage) or "Back to the Idea queue".
 * `line` is the line dropped on; null for the Idea queue.
 */
export function dropWords(
  drop: Drop,
  idea: Idea,
  stages: Stage[],
  line: BoardLine | null,
): RouteWords {
  if (drop.kind === "route") return routeWords(stages, drop.route);
  if (drop.kind === "finish") return { label: "Finish" };
  if (drop.to === null) return { label: "Back to the Idea queue" };
  const stage = placeLabel(stages, drop.to);
  if (!isQueued(idea) || !line || line.id === null) return { label: `Move to ${stage}` };
  return {
    label:
      line.stages[0]?.id === drop.to
        ? `Start ${line.name}`
        : `Start ${line.name} at ${stage}`,
  };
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

/** Which way an arrow key goes along the stops: Down and Right forward, Up and Left back. */
export type Direction = "forward" | "back";

/** A stop as the arrow keys see it, listed in the order the stops come on the page. */
interface BoardStop {
  id: string;
  /** Whether the held chip can be dropped there. */
  reachable: boolean;
}

/**
 * The stop an arrow key takes a held chip to (#97): from the stop it is at, the next one that
 * way that takes a drop. It follows the line's order, not the screen's, so the same key goes
 * to the next Stage whether the line runs down a phone or across a desktop.
 */
export function nextStop(
  stops: BoardStop[],
  here: string,
  direction: Direction,
): BoardStop | undefined {
  const at = stops.findIndex((stop) => stop.id === here);
  if (at === -1) return undefined;
  const ahead =
    direction === "forward" ? stops.slice(at + 1) : stops.slice(0, at).reverse();
  return ahead.find((stop) => stop.reachable);
}

/** A Route's words read aloud: "Needs more grilling, to Grill". */
const routeSentence = (words: RouteWords) =>
  words.targetLabel ? `${words.label}, to ${words.targetLabel}` : words.label;

/** What the live region says while a chip is dragged (#97), in the domain's words. */
export const dragAnnouncements = {
  pickedUp: (title: string) =>
    `Picked up ${title}. The arrow keys go between the stops it can reach, Space drops it, Escape puts it back.`,
  over: (title: string, stop: string | undefined, words: RouteWords | undefined) =>
    stop && words
      ? `${title} over ${stop}: ${routeSentence(words)}.`
      : `${title} is over no stop it can go to.`,
  dropped: (title: string, words: RouteWords | undefined) =>
    words ? `${title}: ${routeSentence(words)}.` : dragAnnouncements.putBack(title),
  putBack: (title: string) => `${title} put back. Nothing moved.`,
  /** How to pick a chip up, for those who hear the board. */
  howTo:
    "To move it, press Space, then the arrow keys go between the stops it can reach. Space drops it, Escape puts it back.",
};
