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
 * On a one-column board, a phone or the panel beside a terminal (ticket 259, Storyboard 10 step 2),
 * it is one full-width well: the Stop's pill on top, the chips at full width, and the add form
 * under them, in the thumb's reach (ticket 517). A long queue shows its last five and folds the
 * older ones above them under `Show all N`, which this Device remembers (ticket 518), so the
 * Flow tabs stay on the first screen. The chips, the fold's button and the form glide (ticket
 * 188): a new chip fades in just above the form as the oldest shown one fades into the fold.
 *
 * A wide board keeps its row, the pill on the left and the form above the chips, until ticket 361.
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
  if (!oneColumn)
    return (
      <Stop stop={stop} axis="row" count={queued.length} drop={drop}>
        {form}
        {none}
        {hint}
        {queued.map(chip)}
      </Stop>
    );
  const { folded, shown } = foldQueue(queued);
  return (
    <Stop stop={stop} axis="column" well count={queued.length} drop={drop}>
      {none}
      {hint}
      <Collapsible
        open={open}
        onOpenChange={(isOpen) => setQueueOpen(workspaceId, isOpen)}
        className="grid gap-1"
      >
        {/*
          The older Ideas open in place, above the newest five. It stays on the page and its
          chips come and go with the board's render, so the glide fades them out as they fold:
          left to the Collapsible, they would go a render later, with no glide.
        */}
        {folded.length > 0 ? (
          <CollapsibleContent forceMount className="grid gap-1">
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
              className="justify-self-start pointer-coarse:min-h-11"
            >
              {open ? "Show fewer" : `Show all ${queued.length}`}
            </Button>
          </CollapsibleTrigger>
        ) : null}
      </Collapsible>
      <div data-glide="queue:add">{form}</div>
    </Stop>
  );
}
