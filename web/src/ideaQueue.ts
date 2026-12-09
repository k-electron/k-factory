/** The value that stands for the Idea queue wherever a picker lists it beside the Stages. */
export const IDEA_QUEUE = "__queue";

/** The Stage id a picker's value stands for: null for the Idea queue. */
export function toStageId(value: string): string | null {
  return value === IDEA_QUEUE ? null : value;
}
