/** How an Idea's children read on the board (#91). */
import type { ChildCount } from "../../src/shared/api.ts";

/** How many of the children are done, once the Idea has any: for the card and its description. */
export function childCountWords(children: ChildCount): string | undefined {
  if (children.total === 0) return undefined;
  return `${children.done} of ${children.total} children done`;
}

/** How many children are still open, while any are: why the parent's Routes wait. */
export function stillOpenWords(children: ChildCount): string | undefined {
  const open = children.total - children.done;
  if (open <= 0) return undefined;
  return open === 1 ? "1 child is still open" : `${open} children are still open`;
}
