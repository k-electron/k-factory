import { api, type Idea, type Stage } from "./api";
import { IDEA_QUEUE, toStageId } from "./ideaQueue";
import { navigate } from "./route";

/** The value that stands for Done wherever a picker lists it beside the Stages. */
const DONE = "__done";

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

/** The picker value for where the Idea is now. */
export function placeOf(idea: Idea): string {
  if (idea.doneAt !== null) return DONE;
  return idea.stageId ?? IDEA_QUEUE;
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
