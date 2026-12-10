import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { type ReactNode, useState } from "react";
import type { Idea } from "../api";
import { dropOn } from "../drag";
import type { BoardLine } from "../metro";
import { takeDrop } from "../move";
import { DONE } from "../place";
import { ErrorAlert } from "./ErrorAlert";
import { useConfirmFinish } from "./FinishConfirmation";
import { DraggedChip } from "./IdeaChip";

/** Whether the chip being dragged could be dropped at a stop of a line, by the line's key. */
export type Reachable = (lineKey: string, stop: string) => boolean;

/**
 * Lets the board's Idea chips be dragged onto the Metro lines' stops (#96): pressed and moved
 * a little with a mouse, or held a moment on a phone so that a quick swipe still scrolls. A
 * drop makes the Move `dropOn` names; the stops it could reach light up while dragging.
 * `lines` are the board's lines by key, as MetroLine names its drop targets.
 */
export function BoardDrag({
  ideas,
  lines,
  chipFlow,
  children,
}: {
  ideas: Idea[];
  lines: Map<string, BoardLine>;
  /** The line a chip shows, as IdeaChip takes it. */
  chipFlow: (idea: Idea) => BoardLine | null;
  children: (reachable: Reachable) => ReactNode;
}) {
  const confirmFinish = useConfirmFinish();
  const [draggedId, setDraggedId] = useState<string>();
  const [error, setError] = useState<string>();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
  const dragged = ideas.find((idea) => idea.id === draggedId);
  const ideaOf = (id: unknown) => ideas.find((idea) => idea.id === id);
  const target = (id: unknown) => {
    const [lineKey = "", stop = ""] = String(id).split("|");
    const line = lines.get(lineKey);
    return line ? { line, stop } : undefined;
  };
  const reachable: Reachable = (lineKey, stop) => {
    const line = lines.get(lineKey);
    return (
      dragged !== undefined && line !== undefined && dropOn(dragged, line, stop) !== null
    );
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggedId(undefined);
    const idea = ideaOf(active.id);
    const at = over ? target(over.id) : undefined;
    if (!idea || !at) return;
    const drop = dropOn(idea, at.line, at.stop);
    if (!drop) return;
    setError(undefined);
    takeDrop(idea, drop, confirmFinish).catch((failure: unknown) =>
      setError(failure instanceof Error ? failure.message : String(failure)),
    );
  };

  const titleOf = (id: unknown) => ideaOf(id)?.title ?? "The Idea";
  const placeOf = (id: unknown) => {
    const at = target(id);
    if (!at) return "a stop";
    const name =
      at.stop === DONE
        ? "Done"
        : (at.line.stages.find((stage) => stage.id === at.stop)?.name ?? "a stop");
    return `${name} on the ${at.line.name} line`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${titleOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${titleOf(active.id)} is over ${placeOf(over.id)}.`
        : `${titleOf(active.id)} is over no stop.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `${titleOf(active.id)} was dropped on ${placeOf(over.id)}.`
        : `${titleOf(active.id)} was put back.`,
    onDragCancel: ({ active }) => `${titleOf(active.id)} was put back.`,
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      accessibility={{ announcements }}
      onDragStart={({ active }) => setDraggedId(String(active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDraggedId(undefined)}
    >
      <ErrorAlert error={error} />
      {children(reachable)}
      <DragOverlay dropAnimation={null}>
        {dragged ? <DraggedChip idea={dragged} flow={chipFlow(dragged)} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
