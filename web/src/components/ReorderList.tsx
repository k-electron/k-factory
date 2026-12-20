import {
  type Announcements,
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  getClientRect,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  type UniqueIdentifier,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { failureMessage } from "../action";
import { motionToken } from "../motion";
import { movedTo } from "../order";
import { Callout } from "./Callout";
import { useHostWait } from "./HostWait";

/** How long a dropped order waits for the state that carries it before the list shows the state. */
const LANDING_MS = 1500;

/** What each row of a list put in order needs: its id, and how a screen reader names it. */
interface Orderable {
  id: string;
  name: string;
}

/** How to hold and drop, for a screen reader, on every handle. */
const HOW_TO =
  "Hold and drag to move it. With the keyboard, press Space to pick it up, the arrow keys to move it, and Space again to drop it; Escape puts it back.";

/** A row being moved: which, to which place, and by what. */
interface Moving {
  id: string;
  to: number;
  by: "pointer" | "keyboard";
  /** Going back where it was, after Escape or a drop outside the list. */
  back?: boolean;
}

/** Where each row was laid out as a move began, so the rest can open its slot by transform. */
interface Layout {
  tops: Map<string, number>;
  heights: Map<string, number>;
  /** The space between one row and the next. */
  gap: number;
}

/**
 * A list the Owner puts in order by each row's handle (ticket 264, design language 3.6), as the
 * board's chips are dragged: a mouse picks a row up after a few pixels, a finger after a 300 ms
 * hold, so a swipe still scrolls. The row rides above the list at `shadow-dragged` while the
 * others slide aside to open its slot, and on the drop it glides into it. On the handle, Space
 * picks the row up in place, the arrow keys move it a place at a time, Space or Enter drops it,
 * and Escape or Tab puts it back. A drop saves the whole order with `save`; until the state
 * that carries it arrives the list keeps the dropped order, and a failure puts it back and says
 * why at the row's handle. While the Host can't be reached the handles are off.
 *
 * While a row moves, the page's order stays as it was and the rows only slide by transform, so
 * nothing is laid out again until the drop, and the browser counts no layout shift (design
 * language 1.6, rule 3). `row` draws a row, given its handle; `lifted` draws what rides above
 * the list in a drag. Each row is marked `glide(item)` for the glides around it (ticket 192).
 */
export function ReorderList<T extends Orderable>({
  items,
  label,
  noun,
  save,
  row,
  lifted,
  glide,
  listGlide,
  className,
  itemClassName,
}: {
  items: readonly T[];
  /** The list's accessible name. */
  label: string;
  /** What a row is, for its handle's name: "Route" names them "Drag Route Needs more grilling". */
  noun?: string;
  save: (order: string[]) => Promise<unknown>;
  row: (item: T, handle: ReactNode) => ReactNode;
  lifted: (item: T) => ReactNode;
  glide: (item: T) => string;
  listGlide: string;
  className?: string;
  itemClassName?: string;
}) {
  const ids = items.map((item) => item.id);
  const [pending, setPending] = useState<string[]>();
  const [moving, setMoving] = useState<Moving>();
  const [layout, setLayout] = useState<Layout>();
  const [failed, setFailed] = useState<{ id: string; error: string }>();
  const [heard, setHeard] = useState("");
  const [landing, setLanding] = useState<{ id: string; from: DOMRect }>();
  const list = useRef<HTMLOListElement>(null);
  const { waits } = useHostWait();
  // The dropped order while it holds the same rows and the state hasn't caught up.
  const base = pending && sameRows(pending, ids) ? pending : ids;
  const from = moving ? base.indexOf(moving.id) : -1;
  const preview = (moving && movedTo(base, from, moving.to)) || base;
  const byId = new Map(items.map((item) => [item.id, item]));
  const nameOf = (id: UniqueIdentifier) => byId.get(String(id))?.name ?? "It";
  const placeIn = (id: string, order: readonly string[]) =>
    `place ${order.indexOf(id) + 1} of ${order.length}`;

  // The dropped order stays until the state carries it.
  const idsKey = ids.join(" ");
  useEffect(() => {
    if (pending && pending.join(" ") === idsKey) setPending(undefined);
  }, [idsKey, pending]);

  // A row going back is let go once it has slid home.
  useEffect(() => {
    if (!moving?.back) return;
    const timer = setTimeout(() => setMoving(undefined), motionToken("open").duration);
    return () => clearTimeout(timer);
  }, [moving]);

  // A dropped row glides from where it was let go into its slot (design language 1.6, rule 7).
  useLayoutEffect(() => {
    if (!landing) return;
    setLanding(undefined);
    const element = list.current?.querySelector(`[data-reorder-row="${landing.id}"]`);
    if (!(element instanceof HTMLElement)) return;
    const to = element.getBoundingClientRect();
    const dx = landing.from.left - to.left;
    const dy = landing.from.top - to.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    const { duration, easing } = motionToken("open");
    element.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
      { duration, easing },
    );
  }, [landing]);

  /** Notes where each row is laid out, before any of them slides. */
  const measure = () => {
    const tops = new Map<string, number>();
    const heights = new Map<string, number>();
    for (const element of list.current?.querySelectorAll<HTMLElement>(
      "[data-reorder-row]",
    ) ?? []) {
      const id = element.dataset.reorderRow ?? "";
      tops.set(id, element.offsetTop);
      heights.set(id, element.offsetHeight);
    }
    const [first, second] = base;
    const gap =
      first && second
        ? (tops.get(second) ?? 0) - (tops.get(first) ?? 0) - (heights.get(first) ?? 0)
        : 0;
    setLayout({ tops, heights, gap });
  };

  /** How far each row slides to show `preview`: down or up by the rows that moved past it. */
  const slideOf = (id: string): number => {
    if (!moving || !layout) return 0;
    const start = layout.tops.get(base[0] ?? "") ?? 0;
    let top = start;
    for (const each of preview) {
      if (each === id) return top - (layout.tops.get(id) ?? start);
      top += (layout.heights.get(each) ?? 0) + layout.gap;
    }
    return 0;
  };

  const drop = (id: string, next: readonly string[]) => {
    setMoving(undefined);
    setFailed(undefined);
    if (next.join(" ") === base.join(" ")) return;
    const order = [...next];
    setPending(order);
    save(order).then(
      () =>
        setTimeout(
          () => setPending((now) => (now === order ? undefined : now)),
          LANDING_MS,
        ),
      (caught: unknown) => {
        setPending(undefined);
        setFailed({ id, error: failureMessage(caught) });
      },
    );
  };
  const putBack = () => setMoving((now) => now && { ...now, to: from, back: true });

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
  );

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    const id = String(active.id);
    setFailed(undefined);
    measure();
    setMoving({ id, to: base.indexOf(id), by: "pointer" });
    if (typeof TouchEvent !== "undefined" && activatorEvent instanceof TouchEvent)
      navigator.vibrate?.(10);
  };
  // Over a row as it was laid out, the row in the air takes that row's place.
  const onDragOver = ({ over }: DragOverEvent) => {
    if (!over) return;
    const to = base.indexOf(String(over.id));
    if (to >= 0) setMoving((now) => now && { ...now, to });
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return putBack();
    const id = String(active.id);
    const air = document.querySelector("[data-reorder-lifted]");
    if (air) setLanding({ id, from: air.getBoundingClientRect() });
    drop(id, preview);
  };

  const onHandleKey = (id: string, event: KeyboardEvent<HTMLElement>) => {
    const holding = moving?.by === "keyboard" && moving.id === id && !moving.back;
    if (!holding) {
      if (event.key !== " " && event.key !== "Enter") return;
      event.preventDefault();
      setFailed(undefined);
      measure();
      setMoving({ id, to: base.indexOf(id), by: "keyboard" });
      setHeard(`Picked up ${nameOf(id)}, ${placeIn(id, base)}.`);
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const to = moving.to + (event.key === "ArrowUp" ? -1 : 1);
      if (to < 0 || to >= base.length) return;
      setMoving({ ...moving, to });
      setHeard(`${nameOf(id)}, ${placeIn(id, movedTo(base, from, to) ?? base)}.`);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      setHeard(`Dropped ${nameOf(id)} at ${placeIn(id, preview)}.`);
      drop(id, preview);
    } else if (event.key === "Escape" || event.key === "Tab") {
      // Escape puts it back and goes no further, so the sheet around the list stays open.
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
      }
      putBack();
      setHeard(`${nameOf(id)} put back.`);
    }
  };

  /** Where the row `id` would land over `overId`, for a screen reader. */
  const placeOver = (id: string, overId: string) =>
    placeIn(id, movedTo(base, base.indexOf(id), base.indexOf(overId)) ?? base);
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${nameOf(active.id)}, ${placeOver(String(active.id), String(over.id))}.`
        : undefined,
    onDragEnd: ({ active }) => `Dropped ${nameOf(active.id)}.`,
    onDragCancel: ({ active }) => `${nameOf(active.id)} put back.`,
  };
  const dragged =
    moving?.by === "pointer" && !moving.back ? byId.get(moving.id) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      // Each row is measured where it is laid out, not where it has slid, so a place is a row
      // as the list stood when the drag began.
      measuring={{
        droppable: {
          strategy: MeasuringStrategy.Always,
          measure: (element) => getClientRect(element, { ignoreTransform: true }),
        },
      }}
      // A held row scrolls the list only near its very edge: on a phone the rows to swap fill
      // most of the screen, and a wider edge would scroll the place away from under the finger.
      autoScroll={{ threshold: { x: 0, y: 0.1 } }}
      accessibility={{ announcements, screenReaderInstructions: { draggable: HOW_TO } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={putBack}
    >
      <ol ref={list} className={className} aria-label={label} data-glide={listGlide}>
        {base.map((id) => {
          const item = byId.get(id);
          if (!item) return null;
          return (
            <ReorderRow
              key={id}
              item={item}
              noun={noun}
              glide={glide(item)}
              className={cn(
                itemClassName,
                // The rows slide while one moves among them, and not as the drop lays them out.
                moving &&
                  "transition-transform duration-(--motion-open-duration) ease-(--motion-open-easing)",
              )}
              slide={slideOf(id)}
              slot={dragged?.id === id}
              raised={moving?.by === "keyboard" && moving.id === id}
              off={waits}
              error={failed?.id === id ? failed.error : undefined}
              onKeyDown={(event) => onHandleKey(id, event)}
              onBlur={() => {
                if (moving?.by === "keyboard" && moving.id === id && !moving.back)
                  putBack();
              }}
              row={row}
            />
          );
        })}
      </ol>
      <p role="status" className="sr-only">
        {heard}
      </p>
      <DragOverlay dropAnimation={null}>
        {dragged ? (
          <div
            data-reorder-lifted
            className="rounded-md bg-shade-raised shadow-dragged ring-2 ring-ring/50"
          >
            {lifted(dragged)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

/** One row: a slot while it rides above the list, raised while the keyboard holds it. */
function ReorderRow<T extends Orderable>({
  item,
  noun,
  glide,
  className,
  slide,
  slot,
  raised,
  off,
  error,
  onKeyDown,
  onBlur,
  row,
}: {
  item: T;
  noun: string | undefined;
  glide: string;
  className: string | undefined;
  /** How far it is drawn below where it is laid out, while a row moves. */
  slide: number;
  slot: boolean;
  raised: boolean;
  off: boolean;
  error: string | undefined;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  onBlur: () => void;
  row: (item: T, handle: ReactNode) => ReactNode;
}) {
  const draggable = useDraggable({ id: item.id, disabled: off });
  const droppable = useDroppable({ id: item.id });
  const name = noun ? `Drag ${noun} ${item.name}` : `Drag ${item.name}`;
  const handle = (
    <Callout error={error}>
      <Button
        ref={draggable.setActivatorNodeRef}
        variant="ghost"
        size="icon"
        data-reorder-handle
        aria-label={name}
        aria-describedby={draggable.attributes["aria-describedby"]}
        aria-pressed={raised}
        disabled={off}
        className="size-10 shrink-0 cursor-grab touch-manipulation select-none text-muted-foreground [-webkit-touch-callout:none] pointer-coarse:size-11"
        {...draggable.listeners}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      >
        <GripVertical />
      </Button>
    </Callout>
  );
  return (
    <li
      ref={(node) => {
        draggable.setNodeRef(node);
        droppable.setNodeRef(node);
      }}
      data-glide={glide}
      data-reorder-row={item.id}
      style={slide ? { transform: `translateY(${slide}px)` } : undefined}
      className={cn(
        className,
        slot && "rounded-md bg-muted/60 [&>*]:opacity-0",
        raised && "relative z-10 rounded-md bg-shade-raised shadow-dragged",
      )}
    >
      {row(item, handle)}
    </li>
  );
}

/** Whether two orders hold the same rows. */
function sameRows(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && [...a].sort().join(" ") === [...b].sort().join(" ");
}
