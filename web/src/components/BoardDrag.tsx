import {
  type Announcements,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardCode,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  type Modifier,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { type ReactNode, useState } from "react";
import type { Idea, Stage } from "../api";
import {
  type Drop,
  type DropTarget,
  dragNews,
  dropOn,
  dropOnQueue,
  dropWords,
  nextStop,
  type Reach,
  type Step,
} from "../drag";
import type { BoardLine } from "../metro";
import { type Land, takeDrop } from "../move";
import { DONE, IDEA_QUEUE, placeLabel, type RouteWords } from "../place";
import { ErrorAlert } from "./ErrorAlert";
import { useConfirmFinish } from "./FinishConfirmation";
import { DraggedChip } from "./IdeaChip";

/**
 * Lifts the chip in the air above and just right of the finger or pointer, wherever on the chip
 * it was picked up, so the finger hides neither the chip nor the stop under it.
 */
const aboveTheFinger: Modifier = ({ activatorEvent, activeNodeRect, transform }) => {
  const at = pointOf(activatorEvent);
  if (!at || !activeNodeRect) return transform;
  return {
    ...transform,
    x: transform.x + at.x - activeNodeRect.left - 16,
    y: transform.y + at.y - activeNodeRect.top - activeNodeRect.height - 28,
  };
};

/** Where a drag was started on screen, by a finger or the mouse. */
function pointOf(event: Event | null): { x: number; y: number } | undefined {
  if (typeof TouchEvent !== "undefined" && event instanceof TouchEvent) {
    const touch = event.touches[0] ?? event.changedTouches[0];
    return touch && { x: touch.clientX, y: touch.clientY };
  }
  return event instanceof MouseEvent ? { x: event.clientX, y: event.clientY } : undefined;
}

const ARROWS: Partial<Record<string, Step>> = {
  [KeyboardCode.Down]: "forward",
  [KeyboardCode.Right]: "forward",
  [KeyboardCode.Up]: "back",
  [KeyboardCode.Left]: "back",
};

const centreOf = (rect: {
  left: number;
  top: number;
  width: number;
  height: number;
}) => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
});

/**
 * An arrow key takes a held chip to the next stop along the board that takes a drop (#97): from
 * the stop it is over, or at first the one it was picked up from.
 */
const toNextStop: KeyboardCoordinateGetter = (event, { context }) => {
  const step = ARROWS[event.code];
  const held = context.collisionRect;
  if (!step || !held) return undefined;
  event.preventDefault();
  const stops = [...context.droppableContainers.values()]
    .filter((stop) => stop.node.current)
    .sort((a, b) => inBoardOrder(a.node.current, b.node.current));
  const here =
    context.over?.id ??
    stops.find(
      (stop) => context.activeNode && stop.node.current?.contains(context.activeNode),
    )?.id;
  if (here === undefined) return undefined;
  const spot = nextStop(
    stops.map((stop) => ({
      id: String(stop.id),
      reachable: !stop.disabled && context.droppableRects.has(stop.id),
    })),
    String(here),
    step,
  );
  const rect = spot && context.droppableRects.get(spot.id);
  if (!rect) return undefined;
  const centre = centreOf(rect);
  return { x: centre.x - held.width / 2, y: centre.y - held.height / 2 };
};

/** Sorts two stops as they come on the page. */
function inBoardOrder(a: HTMLElement | null, b: HTMLElement | null): number {
  if (!a || !b) return 0;
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/**
 * Under a pointer, the stop the pointer is in; from the keyboard, which has no pointer, the stop
 * the held chip's centre is in.
 */
const stopUnder: CollisionDetection = (args) => {
  if (args.pointerCoordinates) return pointerWithin(args);
  const held = centreOf(args.collisionRect);
  return args.droppableContainers.flatMap((container) => {
    const rect = args.droppableRects.get(container.id);
    const inside =
      rect &&
      held.x >= rect.left &&
      held.x <= rect.left + rect.width &&
      held.y >= rect.top &&
      held.y <= rect.top + rect.height;
    return inside
      ? [{ id: container.id, data: { droppableContainer: container, value: 0 } }]
      : [];
  });
};

/**
 * Lets the board's Idea chips be dragged onto the stops (#96): pressed and moved a little with
 * a mouse, or held a moment on a phone so that a quick swipe still scrolls. While a chip is
 * dragged the stops it could land on light up, the others dim, and the chip in the air says what
 * the drop does; a drop makes that Move. The page stays where it is: `land` gets the Session
 * the Move opened (#94). `lines` are the board's lines by the key MetroLine gives its stops.
 */
export function BoardDrag({
  ideas,
  stages,
  lines,
  chipFlow,
  land,
  children,
}: {
  ideas: Idea[];
  stages: Stage[];
  lines: Map<string, BoardLine>;
  /** The line a chip shows, as IdeaChip takes it. */
  chipFlow: (idea: Idea) => BoardLine | null;
  land: Land;
  children: (reach: (target: DropTarget) => Reach) => ReactNode;
}) {
  const confirmFinish = useConfirmFinish();
  const [draggedId, setDraggedId] = useState<string>();
  const [over, setOver] = useState<DropTarget>();
  const [error, setError] = useState<string>();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    // Space picks a chip up, so Enter still opens its sheet; Tab, like Escape, puts it back.
    useSensor(KeyboardSensor, {
      coordinateGetter: toNextStop,
      keyboardCodes: {
        start: [KeyboardCode.Space],
        cancel: [KeyboardCode.Esc, KeyboardCode.Tab],
        end: [KeyboardCode.Space, KeyboardCode.Enter],
      },
    }),
  );
  const dragged = ideas.find((idea) => idea.id === draggedId);
  const dropAt = (idea: Idea, target: DropTarget): Drop | null => {
    if (target.lineKey === null) return dropOnQueue(idea);
    const line = lines.get(target.lineKey);
    return line ? dropOn(idea, line, target.stop) : null;
  };
  const reach = (target: DropTarget): Reach => {
    if (!dragged) return "idle";
    return dropAt(dragged, target) ? "reachable" : "out";
  };
  /** What a drop of `idea` on `target` would do, in words; none where it can't go. */
  const wordsAt = (
    idea: Idea,
    target: DropTarget | undefined,
  ): RouteWords | undefined => {
    const drop = target && dropAt(idea, target);
    if (!target || !drop) return undefined;
    const line = target.lineKey === null ? null : (lines.get(target.lineKey) ?? null);
    return dropWords(drop, idea, stages, line);
  };
  const words = dragged && wordsAt(dragged, over);
  const announcements = announce(ideas, stages, wordsAt);

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    setDraggedId(String(active.id));
    // A short buzz where the phone offers one: the chip is in hand.
    if (typeof TouchEvent !== "undefined" && activatorEvent instanceof TouchEvent)
      navigator.vibrate?.(10);
  };
  const onDragEnd = ({ over: target }: DragEndEvent) => {
    const idea = dragged;
    setDraggedId(undefined);
    setOver(undefined);
    const at = target?.data.current as DropTarget | undefined;
    const drop = idea && at ? dropAt(idea, at) : null;
    if (!idea || !drop) return;
    setError(undefined);
    takeDrop(idea, drop, confirmFinish, land).catch((failure: unknown) =>
      setError(failure instanceof Error ? failure.message : String(failure)),
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={stopUnder}
      accessibility={{ announcements }}
      onDragStart={onDragStart}
      onDragOver={({ over: target }) =>
        setOver(target?.data.current as DropTarget | undefined)
      }
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setDraggedId(undefined);
        setOver(undefined);
      }}
    >
      <ErrorAlert error={error} />
      {children(reach)}
      <DragOverlay dropAnimation={null} modifiers={[aboveTheFinger]}>
        {dragged ? (
          <DraggedChip idea={dragged} flow={chipFlow(dragged)} words={words} />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

/** What a stop is called aloud: a Stage's name, Done, or the Idea queue. */
function stopName(stages: Stage[], stop: string): string {
  if (stop === DONE) return "Done";
  if (stop === IDEA_QUEUE) return "the Idea queue";
  return placeLabel(stages, stop);
}

/** The live region's words for each step of a drag, by keyboard or pointer (#97). */
function announce(
  ideas: Idea[],
  stages: Stage[],
  wordsAt: (idea: Idea, target: DropTarget | undefined) => RouteWords | undefined,
): Announcements {
  const ideaOf = (id: UniqueIdentifier) => ideas.find((idea) => idea.id === String(id));
  const titleOf = (id: UniqueIdentifier) => ideaOf(id)?.title ?? "The Idea";
  const at = (over: { data: { current?: unknown } } | null) =>
    over?.data.current as DropTarget | undefined;
  const wordsFor = (id: UniqueIdentifier, target: DropTarget | undefined) => {
    const idea = ideaOf(id);
    return idea && wordsAt(idea, target);
  };
  return {
    onDragStart: ({ active }) => dragNews.pickedUp(titleOf(active.id)),
    onDragOver: ({ active, over }) => {
      const target = at(over);
      return dragNews.over(
        titleOf(active.id),
        target && stopName(stages, target.stop),
        wordsFor(active.id, target),
      );
    },
    onDragEnd: ({ active, over }) =>
      dragNews.dropped(titleOf(active.id), wordsFor(active.id, at(over))),
    onDragCancel: ({ active }) => dragNews.putBack(titleOf(active.id)),
  };
}
