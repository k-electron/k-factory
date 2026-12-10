import type { Flow, Session } from "../../src/shared/api.ts";
import { openToContinue } from "../../src/shared/pipeline.ts";
import { type AppState, api, type Idea, type Route, type Stage } from "./api";
import type { Drop } from "./drag";
import {
  DONE,
  IDEA_QUEUE,
  type RouteWords,
  routesOffered,
  routeWords,
  toStageId,
} from "./place";
import { openWithPromptTyped } from "./sessionView";

/** Where an Idea can be moved, as a picker lists it. */
export interface MoveTarget {
  value: string;
  label: string;
}

/**
 * The Idea queue, every Stage, and Done when the Idea is at a Stage or already Done: an Idea in
 * the Idea queue can't be finished.
 */
export function moveTargets(idea: Idea, stages: Stage[]): MoveTarget[] {
  const targets = [
    { value: IDEA_QUEUE, label: "Idea queue" },
    ...stages.map((stage) => ({ value: stage.id, label: stage.name })),
  ];
  if (idea.stageId !== null || idea.doneAt !== null) {
    targets.push({ value: DONE, label: "Done" });
  }
  return targets;
}

/**
 * Finishes an Idea with `finish`, asking first whether its running Sessions should stop
 * (#84). `finish` takes the answer.
 */
export type ConfirmFinish = (
  idea: Idea,
  finish: (stopSessions: boolean) => Promise<unknown>,
) => Promise<void>;

/** A Move an Idea offers as a button, ahead of the picker. */
export interface MoveOffer extends RouteWords {
  key: string;
  /** The Stage a Route goes to; undefined for an offer that isn't a Route. */
  toStageId?: string | null;
  take: () => Promise<void>;
}

/**
 * The Moves an Idea offers first (#63): its Stage's Routes in order, of those sharing a name the
 * one on its Flow (issue 100), or from the Idea queue each
 * Flow to start (#96), else the first Stage when there are no Flows. A Route without a name
 * reads as where it goes: "Move to Spec", "Finish". A Done Idea, or one at a Stage that no
 * longer exists, offers none.
 */
export function moveOffers(
  idea: Idea,
  stages: Stage[],
  flows: Flow[],
  confirmFinish: ConfirmFinish,
): MoveOffer[] {
  if (idea.doneAt !== null) return [];
  if (idea.stageId === null) {
    const starts = flows.filter((flow) => flow.stageIds.length > 0);
    if (starts.length > 0)
      return starts.map((flow) => ({
        key: flow.id,
        label: `Start ${flow.name}`,
        take: () =>
          api.startFlow(idea.id, flow.id).then(({ sessionId }) => landIn(sessionId)),
      }));
    const first = stages[0];
    if (!first) return [];
    return [
      {
        key: first.id,
        label: `Move to ${first.name}`,
        take: () => moveIdeaTo(idea, first.id, confirmFinish),
      },
    ];
  }
  const stage = stages.find((s) => s.id === idea.stageId);
  if (!stage) return [];
  const flowStageIds = flows.find((flow) => flow.id === idea.flowId)?.stageIds ?? null;
  return routesOffered(stage, flowStageIds).map((route) => ({
    key: route.id,
    toStageId: route.toStageId,
    ...routeWords(stages, route),
    take: () => takeRoute(idea, route, confirmFinish),
  }));
}

/**
 * The running Session a Move onto `stageId` would type into (ticket 167), so its context fill
 * can show beside the Move: one whose Stage carries on, picked as the server picks it
 * (ADR 0006). Undefined when the Move starts afresh or the Session isn't running.
 */
export function continuedSession(
  idea: Idea,
  stageId: string | null | undefined,
  state: Pick<AppState, "stages" | "flows" | "sessions" | "sessionOpens">,
): Session | undefined {
  const stage = state.stages.find((each) => each.id === stageId);
  if (stage?.policy !== "continue") return undefined;
  const open = openToContinue(
    state.sessionOpens,
    idea.id,
    flowStageIds(idea, state.flows),
  );
  const session = state.sessions.find((each) => each.id === open?.sessionId);
  return session?.state === "running" ? session : undefined;
}

/** The Stages of the Idea's Flow, none when that Flow is gone, or null when it has none. */
function flowStageIds(idea: Idea, flows: readonly Flow[]): string[] | null {
  if (idea.flowId === null) return null;
  return flows.find((flow) => flow.id === idea.flowId)?.stageIds ?? [];
}

/** Takes one of the Idea's Stage's Routes: a Route to Done asks first when Sessions run. */
function takeRoute(
  idea: Idea,
  route: Route,
  confirmFinish: ConfirmFinish,
  land: Land = landIn,
): Promise<void> {
  return route.toStageId === null
    ? confirmFinish(idea, (stop) => api.takeRoute(idea.id, route.id, stop))
    : api.takeRoute(idea.id, route.id).then(({ sessionId }) => land(sessionId));
}

/**
 * Makes the Move a drop on a stop stands for (#96), then hands `land` the Session it opened or
 * carried on, if any: the board stays where it is, and a terminal beside it may switch (#94).
 */
export function takeDrop(
  idea: Idea,
  drop: Drop,
  confirmFinish: ConfirmFinish,
  land: Land,
): Promise<void> {
  if (drop.kind === "route") return takeRoute(idea, drop.route, confirmFinish, land);
  if (drop.kind === "finish")
    return confirmFinish(idea, (stop) => api.finishIdea(idea.id, stop));
  return api
    .moveIdea(idea.id, drop.to, drop.flowId)
    .then(({ sessionId }) => land(sessionId));
}

/** What to do with the Session a Move opened or carried on, or null when it opened none. */
export type Land = (sessionId: string | null) => void;

/** Goes to the terminal of the Session a Move opened or carried on, if it did. */
export function landIn(sessionId: string | null): void {
  if (sessionId) openWithPromptTyped(sessionId);
}

/**
 * Moves the Idea to a picker's value: finishes it for Done, asking first when its Sessions
 * run; otherwise moves it and lands in the terminal of the Session the Move opened or carried
 * on, if it did.
 */
export async function moveIdeaTo(
  idea: Idea,
  value: string,
  confirmFinish: ConfirmFinish,
): Promise<void> {
  if (value === DONE) {
    await confirmFinish(idea, (stop) => api.finishIdea(idea.id, stop));
    return;
  }
  landIn((await api.moveIdea(idea.id, toStageId(value))).sessionId);
}
