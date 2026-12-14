/**
 * The Idea queue's fold on a one-column board (ticket 518, Storyboard 10 step 2): a long queue
 * shows its last five Ideas, those nearest the add form, and folds the older ones above them,
 * so the Flow tabs stay on the first screen. This Device keeps each Workspace's queue open or
 * folded (design language 3.9).
 */
import { workspaceFold } from "./workspaceFold.ts";

/** How many of the queue's Ideas show while it is folded. */
export const QUEUE_SHOWN = 5;

/** The queued Ideas, in the queue's order, split into the folded and the shown. */
export function foldQueue<T>(queued: readonly T[]): { folded: T[]; shown: T[] } {
  const cut = Math.max(0, queued.length - QUEUE_SHOWN);
  return { folded: queued.slice(0, cut), shown: queued.slice(cut) };
}

const fold = workspaceFold("queue-open");

/** Whether the Workspace's queue is open on this Device. */
export const queueOpen = fold.isOpen;
/** The same, drawn again as it changes. */
export const useQueueOpen = fold.useOpen;
/** Opens or folds the Workspace's queue. */
export const setQueueOpen = fold.setOpen;
/** Forgets the Workspaces that have gone. */
export const forgetQueueOpenOfMissing = fold.forgetMissing;
