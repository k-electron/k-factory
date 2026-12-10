import { api, type Idea, type Stage } from "./api";
import { DONE, IDEA_QUEUE, placeLabel, toStageId } from "./place";
import { navigate } from "./route";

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

/** A Move an Idea offers as a button, ahead of the picker. */
export interface MoveOffer {
  key: string;
  label: string;
  /** Where a named Route goes, shown after its name; undefined when the label says it. */
  targetLabel?: string;
  take: () => Promise<void>;
}

/** How a Move to a Stage reads when nothing else names it. */
const moveToLabel = (stageName: string) => `Move to ${stageName}`;

/**
 * The Moves an Idea offers first (#63): its Stage's Routes in order, or the first Stage from
 * the Idea queue. A Route without a name reads as where it goes: "Move to Spec", "Finish". A
 * Done Idea, or one at a Stage that no longer exists, offers none.
 */
export function moveOffers(idea: Idea, stages: Stage[]): MoveOffer[] {
  if (idea.doneAt !== null) return [];
  if (idea.stageId === null) {
    const first = stages[0];
    if (!first) return [];
    return [
      {
        key: first.id,
        label: moveToLabel(first.name),
        take: () => moveIdeaTo(idea.id, first.id),
      },
    ];
  }
  const routes = stages.find((stage) => stage.id === idea.stageId)?.routes ?? [];
  return routes.map((route) => {
    const finishes = route.toStageId === null;
    const targetLabel = placeLabel(stages, route.toStageId, finishes);
    return {
      key: route.id,
      label: route.name || (finishes ? "Finish" : moveToLabel(targetLabel)),
      targetLabel: route.name ? targetLabel : undefined,
      take: async () => landIn((await api.takeRoute(idea.id, route.id)).sessionId),
    };
  });
}

/** Goes to the terminal of the Session a Move opened or carried on, if it did. */
function landIn(sessionId: string | null): void {
  if (sessionId) navigate({ page: "terminal", sessionId });
}

/**
 * Moves the Idea to a picker's value: finishes it for Done; otherwise moves it and lands in the
 * terminal of the Session the Move opened or carried on, if it did.
 */
export async function moveIdeaTo(id: string, value: string): Promise<void> {
  if (value === DONE) {
    await api.finishIdea(id);
    return;
  }
  landIn((await api.moveIdea(id, toStageId(value))).sessionId);
}
