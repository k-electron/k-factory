import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardCode,
  KeyboardSensor,
  type Modifier,
  MouseSensor,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { failureMessage } from "../action";
import type { Idea, Stage } from "../api";
import {
  type Drop,
  type DropTarget,
  dragAnnouncements,
  dropOn,
  dropOnQueue,
  dropWords,
  type Reach,
} from "../drag";
import { stopUnder, toNextStop } from "../dragSensing";
import { landedRect, type Point, useGlide } from "../glide";
import type { BoardLine } from "../metro";
import { takeDrop } from "../move";
import { pickerValueOf, type RouteWords, spokenStop } from "../place";
import { Callout, type Measurable } from "./Callout";
import { useConfirmFinish } from "./FinishConfirmation";
import { chipOf, DraggedChip, ParkedChip, ParkedIdea } from "./IdeaChip";

/**
 * How long a dropped chip waits where it was let go once the Host has answered, for the state
 * that carries the Move to arrive. A Move that changed nothing, such as a Finish that first asks,
 * then slides back.
 */
const LANDING_MS = 1500;

/** A dropped chip waiting where it was let go (ticket 188). */
interface Parked {
  ideaId: string;
  /** Its place as it was dropped: while the Idea is still there, the Move hasn't landed. */
  place: string;
  /** The centre of the chip in the air as it was let go. */
  at: Point;
  /** Let go where no Stop takes it: it goes straight back. */
  back: boolean;
}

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

/**
 * Lets the board's Idea chips be dragged onto the stops (#96): pressed and moved a little with
 * a mouse, or held a moment on a phone so that a quick swipe still scrolls. While a chip is
 * dragged the stops it could land on light up, the others dim, and the chip in the air says what
 * the drop does; a drop makes that Move, and lands in the Session it opened, as a Route does
 * (ticket 180). `lines` are the board's lines by the key MetroLine gives its stops.
 */
export function BoardDrag({
  ideas,
  stages,
  lines,
  chipFlow,
  compactsAt,
  children,
}: {
  ideas: Idea[];
  stages: Stage[];
  lines: Map<string, BoardLine>;
  /** Whether a Move of the Idea onto the Stage compacts its conversation first (ticket 658). */
  compactsAt: (idea: Idea, stageId: string | null) => boolean;
  /** The line a chip shows, as IdeaChip takes it. */
  chipFlow: (idea: Idea) => BoardLine | null;
  children: (reach: (target: DropTarget) => Reach) => ReactNode;
}) {
  const confirmFinish = useConfirmFinish();
  const [draggedId, setDraggedId] = useState<string>();
  const [over, setOver] = useState<DropTarget>();
  // The chip whose drop failed, and why: the Callout shows at that chip (ticket 205).
  const [failed, setFailed] = useState<{ ideaId: string; error: string }>();
  // One anchor per failed chip, since the Callout re-anchors whenever it gets a new one.
  const failedId = failed?.ideaId;
  const failedChip = useMemo(() => (failedId ? chipAt(failedId) : undefined), [failedId]);
  const [parked, setParked] = useState<Parked>();
  const board = useRef<HTMLDivElement>(null);
  useGlide(board);
  // It waits only while the Idea is where it was: once the Move lands, the chip glides home.
  const parkedIdea = parked && ideas.find((idea) => idea.id === parked.ideaId);
  const waiting =
    parked && !parked.back && parkedIdea && pickerValueOf(parkedIdea) === parked.place
      ? parked
      : undefined;
  // Drawn once where it was let go, so a chip that goes back starts from there.
  useEffect(() => {
    if (parked && !waiting) setParked(undefined);
  }, [parked, waiting]);
  const shownParked = parked?.back ? parked : waiting;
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
  /** Leaves the chip where it was let go: to wait for its Move, or to go `back` from there. */
  const park = (idea: Idea, back: boolean): Parked | undefined => {
    const lifted = document.querySelector("[data-dragged-chip]");
    if (!lifted) return undefined;
    const box = lifted.getBoundingClientRect();
    const spot = {
      ideaId: idea.id,
      place: pickerValueOf(idea),
      at: { x: box.left + box.width / 2, y: box.top + box.height / 2 },
      back,
    };
    setParked(spot);
    return spot;
  };
  const unpark = (spot: Parked | undefined) =>
    setParked((now) => (now === spot ? undefined : now));
  const putBack = () => {
    if (dragged) park(dragged, true);
    setDraggedId(undefined);
    setOver(undefined);
  };
  const onDragEnd = ({ over: target }: DragEndEvent) => {
    const idea = dragged;
    const at = targetOf(target);
    const drop = idea && at ? dropAt(idea, at) : null;
    if (!idea || !drop) return putBack();
    setDraggedId(undefined);
    setOver(undefined);
    setFailed(undefined);
    const spot = park(idea, false);
    const to =
      drop.kind === "route"
        ? drop.route.toStageId
        : drop.kind === "move"
          ? drop.to
          : null;
    takeDrop(idea, drop, confirmFinish, { compactFirst: compactsAt(idea, to) }).then(
      () => setTimeout(() => unpark(spot), LANDING_MS),
      (failure: unknown) => {
        unpark(spot);
        setFailed({ ideaId: idea.id, error: failureMessage(failure) });
      },
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={stopUnder}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: dragAnnouncements.howTo },
      }}
      onDragStart={onDragStart}
      onDragOver={({ over: target }) => setOver(targetOf(target))}
      onDragEnd={onDragEnd}
      onDragCancel={putBack}
    >
      <Callout error={failed?.error} at={failedChip} />
      <ParkedIdea.Provider value={shownParked?.ideaId}>
        {/* Nothing in the board is an anchor for scrolling: what moves glides instead. */}
        <div ref={board} className="[overflow-anchor:none]">
          {children(reach)}
          {shownParked && parkedIdea ? (
            <ParkedChip
              idea={parkedIdea}
              flow={chipFlow(parkedIdea)}
              at={shownParked.at}
            />
          ) : null}
        </div>
      </ParkedIdea.Provider>
      {/* The drop is the board's own: the chip waits where it was let go (ParkedChip). */}
      <DragOverlay dropAnimation={null} modifiers={[aboveTheFinger]}>
        {dragged ? (
          <DraggedChip idea={dragged} flow={chipFlow(dragged)} words={words} />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

/** The live region's words for each step of a drag, by keyboard or pointer (#97). */
function announce(
  ideas: Idea[],
  stages: Stage[],
  wordsAt: (idea: Idea, target: DropTarget | undefined) => RouteWords | undefined,
): Announcements {
  const ideaOf = (id: UniqueIdentifier) => ideas.find((idea) => idea.id === String(id));
  const titleOf = (id: UniqueIdentifier) => ideaOf(id)?.title ?? "The Idea";
  const wordsFor = (id: UniqueIdentifier, target: DropTarget | undefined) => {
    const idea = ideaOf(id);
    return idea && wordsAt(idea, target);
  };
  return {
    onDragStart: ({ active }) => dragAnnouncements.pickedUp(titleOf(active.id)),
    onDragOver: ({ active, over }) => {
      const target = targetOf(over);
      return dragAnnouncements.over(
        titleOf(active.id),
        target && spokenStop(stages, target.stop),
        wordsFor(active.id, target),
      );
    },
    onDragEnd: ({ active, over }) =>
      dragAnnouncements.dropped(titleOf(active.id), wordsFor(active.id, targetOf(over))),
    onDragCancel: ({ active }) => dragAnnouncements.putBack(titleOf(active.id)),
  };
}

/** The stop a drop lands on, as MetroLine's stops carry it. */
function targetOf(over: { data: { current?: unknown } } | null): DropTarget | undefined {
  return over?.data.current as DropTarget | undefined;
}

/**
 * Where the chip of an Idea is, measured each time the Callout places itself: where it lands,
 * though it may still be sliding back there.
 */
function chipAt(ideaId: string): Measurable {
  return {
    getBoundingClientRect: () => {
      const chip = chipOf(ideaId);
      return chip ? landedRect(chip) : new DOMRect();
    },
  };
}
