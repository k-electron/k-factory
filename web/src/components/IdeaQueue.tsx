import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { Idea } from "../api";
import type { DropTarget, Reach } from "../drag";
import { IDEA_QUEUE } from "../place";
import { foldQueue, setQueueOpen } from "../queueFold";
import { AddIdeaForm } from "./AddIdeaForm";
import { Stop } from "./MetroLine";
import { NoIdeasYet } from "./NoIdeasYet";
import { QueueDragHint } from "./QueueDragHint";

/**
 * The board's Idea queue: its Stop, the add form and the queued chips, in the queue's order.
 *
 * It is one well spanning the board, above the Flows (ticket 259, Storyboard 10 step 2): the
 * Stop's pill on top, the chips, and the add form under them, in the thumb's reach (ticket 517).
 * A long queue shows its last five and folds the older ones above them under `Show all N`, which
 * this Device remembers (ticket 518), so the Flows stay on the first screen. The chips, the
 * fold's button and the form glide (ticket 188): a new chip fades in just above the form as the
 * oldest shown one fades into the fold.
 *
 * On a one-column board, a phone or the panel beside a terminal, the chips are at full width. On
 * a wide one they sit in rows, and the form keeps to a width where its field shows a title whole
 * without stretching across the screen (ticket 361).
 */
export function IdeaQueue({
  workspaceId,
  queued,
  empty,
  oneColumn,
  open,
  quietAdd,
  reach,
  chip,
}: {
  workspaceId: string;
  /** The Ideas in the queue, in its order. */
  queued: readonly Idea[];
  /** Whether the Workspace has no Ideas at all, so its empty picture shows. */
  empty: boolean;
  oneColumn: boolean;
  /**
   * Whether this Device keeps the queue open. The board reads it, so that opening and folding
   * render the board, which glides what moved.
   */
  open: boolean;
  /** Add as an outline Button, where another action is the view's one default (ticket 355). */
  quietAdd: boolean;
  reach: (target: DropTarget) => Reach;
  chip: (idea: Idea) => ReactNode;
}) {
  const stop = { id: IDEA_QUEUE, name: "Idea queue" };
  const drop = { target: { lineKey: null, stop: IDEA_QUEUE }, reach, color: null };
  const form = <AddIdeaForm workspaceId={workspaceId} quiet={quietAdd} />;
  const none = empty ? <NoIdeasYet /> : null;
  const hint = queued.length > 0 ? <QueueDragHint /> : null;
  const { folded, shown } = foldQueue(queued);
  // In rows the fold opens into the same grid, so the older chips take the cells before the newest.
  const chips = oneColumn
    ? "grid gap-1"
    : "grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-1";
  return (
    <Stop stop={stop} axis="column" well count={queued.length} drop={drop}>
      {none}
      {hint}
      <Collapsible
        open={open}
        onOpenChange={(isOpen) => setQueueOpen(workspaceId, isOpen)}
        className={chips}
      >
        {/*
          The older Ideas open in place, above the newest five. It stays on the page and its
          chips come and go with the board's render, so the glide fades them out as they fold:
          left to the Collapsible, they would go a render later, with no glide.
        */}
        {folded.length > 0 ? (
          <CollapsibleContent
            forceMount
            className={oneColumn ? "grid gap-1" : "contents"}
          >
            {open ? folded.map(chip) : null}
          </CollapsibleContent>
        ) : null}
        {shown.map(chip)}
        {folded.length > 0 ? (
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              data-glide="queue:fold"
              className="col-span-full justify-self-start pointer-coarse:min-h-11"
            >
              {open ? "Show fewer" : `Show all ${queued.length}`}
            </Button>
          </CollapsibleTrigger>
        ) : null}
      </Collapsible>
      <div data-glide="queue:add" className={oneColumn ? undefined : "w-full max-w-xl"}>
        {form}
      </div>
    </Stop>
  );
}
