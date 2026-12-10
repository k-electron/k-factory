import {
  type ClientRect,
  type CollisionDetection,
  KeyboardCode,
  type KeyboardCoordinateGetter,
  pointerWithin,
} from "@dnd-kit/core";
import { type Direction, nextStop } from "./drag.ts";

/**
 * How a dragged chip finds its stop on the page (#97), for dnd-kit: the arrow keys take it from
 * stop to stop, and the stop under it is the one it would drop on.
 */
const ARROWS: Partial<Record<string, Direction>> = {
  [KeyboardCode.Down]: "forward",
  [KeyboardCode.Right]: "forward",
  [KeyboardCode.Up]: "back",
  [KeyboardCode.Left]: "back",
};

type Point = { x: number; y: number };

const centreOf = (rect: ClientRect): Point => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
});

const contains = (rect: ClientRect, point: Point) =>
  point.x >= rect.left &&
  point.x <= rect.right &&
  point.y >= rect.top &&
  point.y <= rect.bottom;

/** Sorts two stops as they come on the page. */
function inPageOrder(a: HTMLElement | null, b: HTMLElement | null): number {
  if (!a || !b) return 0;
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/**
 * An arrow key takes a held chip to the next stop that takes a drop, in the order the stops come
 * on the page: from the stop it is over, or at first the one it was picked up from.
 */
export const toNextStop: KeyboardCoordinateGetter = (event, { context }) => {
  const direction = ARROWS[event.code];
  const held = context.collisionRect;
  if (!direction || !held) return undefined;
  event.preventDefault();
  const { activeNode, droppableRects, over } = context;
  const stops = [...context.droppableContainers.values()]
    .filter((stop) => stop.node.current)
    .sort((a, b) => inPageOrder(a.node.current, b.node.current));
  const here =
    over?.id ??
    stops.find((stop) => activeNode && stop.node.current?.contains(activeNode))?.id;
  if (here === undefined) return undefined;
  const next = nextStop(
    stops.map((stop) => ({
      id: String(stop.id),
      reachable: !stop.disabled && droppableRects.has(stop.id),
    })),
    String(here),
    direction,
  );
  const rect = next && droppableRects.get(next.id);
  if (!rect) return undefined;
  const centre = centreOf(rect);
  return { x: centre.x - held.width / 2, y: centre.y - held.height / 2 };
};

/**
 * Under a pointer, the stop the pointer is in; from the keyboard, which has no pointer, the stop
 * the held chip's centre is in.
 */
export const stopUnder: CollisionDetection = (args) => {
  if (args.pointerCoordinates) return pointerWithin(args);
  const held = centreOf(args.collisionRect);
  return args.droppableContainers.flatMap((container) => {
    const rect = args.droppableRects.get(container.id);
    return rect && contains(rect, held)
      ? [{ id: container.id, data: { droppableContainer: container, value: 0 } }]
      : [];
  });
};
