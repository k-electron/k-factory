import type { Flow, Session } from "../../src/shared/api.ts";
import { openToContinue } from "../../src/shared/pipeline.ts";
import { type AppState, api, type Idea, type Route, type Stage } from "./api";
import type { Drop } from "./drag";
import { CONTEXT_LINES, contextFill } from "./meters";
import { DONE, type RouteWords, routesOffered, routeWords, toStageId } from "./place";
import { moveLine } from "./sessionPolicy";
import { openWithPromptTyped } from "./sessionView";

/**
 * Finishes an Idea with `finish`, asking first whether its running Sessions should stop
 * (#84). `finish` takes the answer.
 */
export type ConfirmFinish = (
  idea: Idea,
  finish: (stopSessions: boolean) => Promise<unknown>,
) => Promise<void>;

/** How a Move onto a Continue Stage carries on: compacted first (ticket 658). */
export interface Arriving {
  compactFirst?: boolean;
}

/** A Move an Idea offers: a Route, shown as a Button or in Move to's list. */
export interface MoveOffer extends RouteWords {
  key: string;
  /** The Stage a Route goes to; undefined for an offer that isn't a Route. */
  toStageId?: string | null;
  /** Why to take it, in one line; "" or undefined for none (ADR 0072). */
  reason?: string;
  /** Whether it is the step its Stage suggests next. */
  suggested?: boolean;
  /** Whether the step is optional, as Retro is (issue 892): never the sheet's default. */
  optional?: boolean;
  take: (arriving?: Arriving) => Promise<void>;
}

/**
 * Whether a Move that carries on `session` compacts its conversation first by default
 * (ticket 658, decision 652): its fill is at or past the Owner's attention line.
 */
export function compactsFirst(session: Session | undefined): boolean {
  const fill = session ? contextFill(session.context) : null;
  return fill !== null && fill >= CONTEXT_LINES.attention;
}

/**
 * The Flows an Idea can start on (ticket 96): from the Idea queue, each Flow with a Stage, in order;
 * none for an Idea elsewhere. The sheet picks one of them and starts it with one button
 * (ticket 253), as a set that grows needs (ADR 0047).
 */
export function flowStarts(idea: Idea, flows: readonly Flow[]): Flow[] {
  if (idea.stageId !== null || idea.doneAt !== null) return [];
  return flows.filter((flow) => flow.stageIds.length > 0);
}

/** Starts the Idea on `flow`, at its first Stage, and lands in the Session that opens. */
export function startOnFlow(idea: Idea, flow: Flow): Promise<void> {
  return api
    .startFlow(idea.id, flow.id)
    .then(({ sessionId }) => landIn(sessionId, idea.id));
}

/**
 * The Moves an Idea offers (#63): its Stage's Routes in order, of those sharing a name the one on
 * its Flow (issue 100), each marked suggested or optional (a Route into Retro, issue 892), or from the
 * Idea queue the first Stage when there are no Flows to start (`flowStarts`). The sheet lays them
 * out (`routeLayout`). A Route without a name reads as where it goes: "Move to Spec", "Finish".
 * A Done Idea, or one at a Stage that no longer exists, offers none.
 */
export function moveOffers(
  idea: Idea,
  stages: Stage[],
  flows: Flow[],
  confirmFinish: ConfirmFinish,
): MoveOffer[] {
  if (idea.doneAt !== null) return [];
  if (idea.stageId === null) {
    if (flowStarts(idea, flows).length > 0) return [];
    const first = stages[0];
    if (!first) return [];
    return [
      {
        key: first.id,
        label: `Move to ${first.name}`,
        take: (arriving) => moveIdeaTo(idea, first.id, confirmFinish, arriving),
      },
    ];
  }
  const stage = stages.find((s) => s.id === idea.stageId);
  if (!stage) return [];
  const flowStageIds = flows.find((flow) => flow.id === idea.flowId)?.stageIds ?? null;
  return routesOffered(stage, flowStageIds).map((route) => ({
    key: route.id,
    toStageId: route.toStageId,
    reason: route.reason,
    suggested: route.suggested,
    optional: stages.find((each) => each.id === route.toStageId)?.name === "Retro",
    ...routeWords(stages, route),
    take: (arriving) => takeRoute(idea, route, confirmFinish, arriving),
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

/**
 * The line under a Route on why the Move onto `stageId` carries on the conversation or starts
 * fresh (ticket 896): it carries on where the Stage continues and the Idea has a conversation
 * to carry on, picked as the server picks it (ADR 0006). None for a Route to Done.
 */
export function moveLineAt(
  idea: Idea,
  stageId: string | null | undefined,
  state: Pick<AppState, "stages" | "flows" | "sessionOpens">,
  compacts: boolean,
): string | null {
  const stage = state.stages.find((each) => each.id === stageId);
  if (!stage) return null;
  const carriesOn =
    openToContinue(state.sessionOpens, idea.id, flowStageIds(idea, state.flows)) !==
    undefined;
  return moveLine(stage, { carriesOn, compacts });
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
  { compactFirst }: Arriving = {},
): Promise<void> {
  return route.toStageId === null
    ? confirmFinish(idea, (stop) => api.takeRoute(idea.id, route.id, stop))
    : api
        .takeRoute(idea.id, route.id, undefined, compactFirst)
        .then(({ sessionId }) => landIn(sessionId, idea.id));
}

/**
 * Makes the Move a drop on a stop stands for (#96), and lands in the Session it opened or
 * carried on, if any, as a Route does, on the board or beside a terminal (ticket 180). Back
 * returns to where the drop was made; a Move that opens no Session stays put.
 */
export function takeDrop(
  idea: Idea,
  drop: Drop,
  confirmFinish: ConfirmFinish,
  arriving: Arriving = {},
): Promise<void> {
  if (drop.kind === "route") return takeRoute(idea, drop.route, confirmFinish, arriving);
  if (drop.kind === "finish")
    return confirmFinish(idea, (stop) => api.finishIdea(idea.id, stop));
  return api
    .moveIdea(idea.id, drop.to, drop.flowId, arriving.compactFirst)
    .then(({ sessionId }) => landIn(sessionId, idea.id));
}

/**
 * Goes to the terminal of the Session a Move opened or carried on, if it did, the Idea's name
 * becoming the Session's title on the way (ticket 189).
 */
function landIn(sessionId: string | null, ideaId: string): void {
  if (sessionId) openWithPromptTyped(sessionId, ideaId);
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
  { compactFirst }: Arriving = {},
): Promise<void> {
  if (value === DONE) {
    await confirmFinish(idea, (stop) => api.finishIdea(idea.id, stop));
    return;
  }
  landIn(
    (await api.moveIdea(idea.id, toStageId(value), null, compactFirst)).sessionId,
    idea.id,
  );
}
