import { api, type Idea, type Stage } from "./api";
import { DONE, IDEA_QUEUE, toStageId } from "./place";
import { navigate } from "./route";

/** Where an Idea can be moved, as a picker lists it. */
export interface MoveTarget {
  value: string;
  label: string;
}

/**
 * The Idea queue, every Stage, and Done when the Idea is at the last Stage or already Done:
 * only an Idea at the last Stage can be finished.
 */
export function moveTargets(idea: Idea, stages: Stage[]): MoveTarget[] {
  const targets = [
    { value: IDEA_QUEUE, label: "Idea queue" },
    ...stages.map((stage) => ({ value: stage.id, label: stage.name })),
  ];
  const atLast = idea.stageId !== null && idea.stageId === stages.at(-1)?.id;
  if (atLast || idea.doneAt !== null) targets.push({ value: DONE, label: "Done" });
  return targets;
}

/**
 * The Move offered first: the next Stage, the first Stage from the Idea queue, or Finish at the
 * last Stage. A Done Idea, or one at a Stage that no longer exists, has none.
 */
export function nextMove(idea: Idea, stages: Stage[]): MoveTarget | undefined {
  if (idea.doneAt !== null) return undefined;
  const to = (stage: Stage | undefined) =>
    stage ? { value: stage.id, label: `Move to ${stage.name}` } : undefined;
  if (idea.stageId === null) return to(stages[0]);
  const stageIndex = stages.findIndex((s) => s.id === idea.stageId);
  if (stageIndex === -1) return undefined;
  return to(stages[stageIndex + 1]) ?? { value: DONE, label: "Finish" };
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
  const { sessionId } = await api.moveIdea(id, toStageId(value));
  if (sessionId) navigate({ page: "terminal", sessionId });
}
