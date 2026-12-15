import { useEffect, useState } from "react";
import type { Idea } from "./api";
import { afterPageChange } from "./pageTransition";

/**
 * Where the board last drew each Idea's chip, for this page's life (ticket 365, Storyboards 6
 * and 7, step 4). A Move or a Start made from an Idea's sheet lands in the Session it opens, so
 * the board doesn't see it happen. Coming back, the board first draws each chip where it last
 * drew it, then where it is, and the board's glide carries it across: once, since the board
 * then remembers the new place. Kept in memory only, so a reload or a first visit draws every
 * chip in place.
 */
interface Drawn {
  stageId: string | null;
  flowId: string | null;
}

const drawn = new Map<string, Drawn>();

/** Done has a landing of its own (ticket 366): only a chip on the Pipeline or queued glides back. */
const onBoard = (place: Pick<Idea, "doneAt">) => place.doneAt === null;

/**
 * The Ideas as the board last drew them: each one that has moved since, back at its old place.
 * The same array when none has, so the board can tell there is nothing to glide.
 */
export function asLastDrawn(ideas: Idea[]): Idea[] {
  let moved = false;
  const then = ideas.map((idea) => {
    const was = drawn.get(idea.id);
    if (!was || !onBoard(idea)) return idea;
    if (was.stageId === idea.stageId && was.flowId === idea.flowId) return idea;
    moved = true;
    return { ...idea, stageId: was.stageId, flowId: was.flowId };
  });
  return moved ? then : ideas;
}

/** Notes where the board draws each Idea now, while the Owner can see the board. */
export function noteDrawn(ideas: readonly Idea[]): void {
  for (const idea of ideas) {
    if (onBoard(idea)) drawn.set(idea.id, { stageId: idea.stageId, flowId: idea.flowId });
    else drawn.delete(idea.id);
  }
}

/**
 * The Ideas as a board draws them. Arriving, the board draws them where it last did; once the
 * page has crossed over and no sheet covers it, where they are, which the glide shows (§1.6 rule
 * 4; under reduced motion a fade in place, rule 8). It notes what it draws only while the Owner
 * can see it, so a Move made from a sheet over it still glides when they come back. Anywhere
 * else the Pipeline shows, such as the panel beside a Session, draws the Ideas where they are.
 */
export function useAsDrawn(
  ideas: Idea[],
  { board, covered }: { board: boolean; covered: boolean },
): Idea[] {
  const [settled, setSettled] = useState(() => !board || asLastDrawn(ideas) === ideas);
  const [crossed, setCrossed] = useState(false);
  useEffect(
    () => (settled ? undefined : afterPageChange(() => setCrossed(true))),
    [settled],
  );
  useEffect(() => {
    if (settled || !crossed || covered) return;
    // A sheet over the board has gone from the address but still slides away: glide once it
    // has, so the Owner sees the chip move rather than the sheet's back.
    return whenNoDialog(() => setSettled(true));
  }, [settled, crossed, covered]);
  useEffect(() => {
    if (board && settled && !covered) noteDrawn(ideas);
  });
  return settled ? ideas : asLastDrawn(ideas);
}

/** Calls `then` once no dialog is drawn on the page, or after a second at most. */
function whenNoDialog(then: () => void): () => void {
  const until = performance.now() + 1000;
  let frame = 0;
  const look = () => {
    if (document.querySelector('[role="dialog"]') && performance.now() < until)
      frame = requestAnimationFrame(look);
    else then();
  };
  frame = requestAnimationFrame(look);
  return () => cancelAnimationFrame(frame);
}
