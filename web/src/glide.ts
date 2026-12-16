import { type RefObject, useLayoutEffect, useRef } from "react";
import { motionToken, reducedMotion } from "./motion";

/**
 * Moves on the board glide (ticket 188, design language §1.6 rules 3, 4 and 7). Each element
 * marked with `data-glide` is named across renders: its chips, its Stops, its lines and its
 * Flow tabs. When a render moves one, it starts where it was and slides home by transform
 * (FLIP), so nothing jumps and the browser counts no layout shift. One that arrives beside
 * something already on the board fades in; one that leaves it fades out. A Stop that moves
 * carries its chips, so each slides only by its own part of the move.
 *
 * `data-glide-ghost` marks a stand-in drawn where the Owner let go of a chip: the chip with
 * that name starts from the stand-in rather than from its old place.
 */
const GLIDE = "data-glide";
const GLIDE_GHOST = "data-glide-ghost";

/** Where one marked element was drawn, by its name. */
interface Seen {
  element: Element;
  rect: DOMRect;
  /**
   * Where it was drawn as far as the glides go: its box less the slides of the elements around
   * it that aren't marked, such as a Stop's contents rising as the line draws in (ticket 241).
   */
  glided: Point;
  /** The name of the nearest marked element around it, which carries it. */
  carrier: string | undefined;
}

/** Where each marked element in `root` is drawn now, a stand-in taking its chip's place. */
function look(root: HTMLElement): Map<string, Seen> {
  const seen = new Map<string, Seen>();
  for (const element of root.querySelectorAll(`[${GLIDE}]`)) {
    // A hidden Flow tab's line is on the page but not drawn: it has nowhere to glide from.
    if (element.getClientRects().length === 0) continue;
    const name = element.getAttribute(GLIDE) ?? "";
    const carrier = element.parentElement?.closest(`[${GLIDE}]`);
    const rect = element.getBoundingClientRect();
    seen.set(name, {
      element,
      rect,
      glided: lessUnmarked(root, element, rect),
      carrier:
        carrier && root.contains(carrier)
          ? (carrier.getAttribute(GLIDE) ?? undefined)
          : undefined,
    });
  }
  for (const ghost of root.querySelectorAll(`[${GLIDE_GHOST}]`)) {
    const name = ghost.getAttribute(GLIDE_GHOST) ?? "";
    const rect = ghost.getBoundingClientRect();
    seen.set(name, {
      element: ghost,
      rect,
      glided: lessUnmarked(root, ghost, rect),
      carrier: undefined,
    });
  }
  return seen;
}

/** `rect`'s corner, less the slides of the unmarked elements between `element` and `root`. */
function lessUnmarked(root: HTMLElement, element: Element, rect: DOMRect): Point {
  let x = rect.left;
  let y = rect.top;
  for (let at = element.parentElement; at && at !== root; at = at.parentElement) {
    if (at.hasAttribute(GLIDE)) continue;
    const slide = slideOf(at);
    x -= slide.x;
    y -= slide.y;
  }
  return { x, y };
}

/** The names a stand-in holds now: their chips stay hidden under it and don't glide yet. */
function ghosts(root: HTMLElement): Set<string> {
  return new Set(
    [...root.querySelectorAll(`[${GLIDE_GHOST}]`)].map(
      (ghost) => ghost.getAttribute(GLIDE_GHOST) ?? "",
    ),
  );
}

/** The slides running now, each with where its element settles, so a render can leave be. */
const running = new WeakMap<Element, { animation: Animation; at: Point }>();

/** A spot on the screen, in CSS pixels from the top left. */
export interface Point {
  x: number;
  y: number;
}

/** The slide drawn on `element` itself right now, if any. */
function slideOf(element: Element): Point {
  const transform = getComputedStyle(element).transform;
  if (!transform || transform === "none") return { x: 0, y: 0 };
  const { m41, m42 } = new DOMMatrixReadOnly(transform);
  return { x: m41, y: m42 };
}

/**
 * Where `element` sits once its own glide is done: its box now, less the slide it is part way
 * through, for anything that points at it, such as a Callout.
 */
export function landedRect(element: Element): DOMRect {
  const rect = element.getBoundingClientRect();
  const slide = slideOf(element);
  return new DOMRect(rect.x - slide.x, rect.y - slide.y, rect.width, rect.height);
}

/**
 * Where a marked element in `root` settles: where it is drawn, less every slide between it and
 * `root`, its own, its carriers' and those of the unmarked elements around it. A Stop's
 * contents still rising as the line draws in move neither this nor `Seen.glided`, so a render
 * during the rise leaves a running glide be rather than starting it again (issue 319).
 */
function settled(root: HTMLElement, seen: Seen): Point {
  let x = seen.rect.left;
  let y = seen.rect.top;
  for (let at: Element | null = seen.element; at && at !== root; at = at.parentElement) {
    const slide = slideOf(at);
    x -= slide.x;
    y -= slide.y;
  }
  return { x, y };
}

const near = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;

/** Fades `element` in with the opening motion. */
function fadeIn(element: Element) {
  const { duration, easing } = motionToken("open");
  if (duration > 0)
    element.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing });
}

/** Slides `element` home from `by` away, with the opening motion, replacing its last slide. */
function slide(element: Element, by: Point, at: Point) {
  running.get(element)?.animation.cancel();
  running.delete(element);
  const { duration, easing } = motionToken("open");
  if (duration <= 0 || near(by, { x: 0, y: 0 })) return;
  const animation = element.animate(
    [{ transform: `translate(${by.x}px, ${by.y}px)` }, { transform: "none" }],
    { duration, easing },
  );
  running.set(element, { animation, at });
}

/** A copy of what left, drawn where it was and faded out, then gone. */
function fadeOut(root: HTMLElement, seen: Seen) {
  const copy = seen.element.cloneNode(true) as HTMLElement;
  for (const attribute of [GLIDE, GLIDE_GHOST, "id", "data-idea"])
    copy.removeAttribute(attribute);
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  // Pinned, unmoving, where it was drawn: only its opacity animates.
  const pinned: [string, string][] = [
    ["position", "fixed"],
    ["left", `${seen.rect.left}px`],
    ["top", `${seen.rect.top}px`],
    ["width", `${seen.rect.width}px`],
    ["height", `${seen.rect.height}px`],
    ["margin", "0"],
    ["translate", "none"],
    ["rotate", "none"],
    ["scale", "none"],
    ["pointer-events", "none"],
    ["z-index", "40"],
  ];
  for (const [property, value] of pinned) copy.style.setProperty(property, value);
  root.append(copy);
  const { duration, easing } = motionToken("close");
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing }).finished.then(
    () => copy.remove(),
    () => copy.remove(),
  );
}

/**
 * Glides what moved in `root` between one render and the next. Call it in the render of the
 * component that owns `root`: it notes where everything is drawn before React changes the page,
 * then slides each moved element from there once it has. With `off`, nothing glides in that
 * render, as while sections rise in on a first draw, whose rise a glide would take for a move.
 */
export function useGlide(
  root: RefObject<HTMLElement | null>,
  { off = false }: { off?: boolean } = {},
): void {
  const before = useRef<Map<string, Seen>>(undefined);
  // Read during render, before the commit changes the page: where each element is drawn now,
  // part way through a glide included.
  if (!off && root.current) before.current = look(root.current);

  useLayoutEffect(() => {
    const board = root.current;
    const was = before.current;
    before.current = undefined;
    if (off || !board || !was) return;
    const now = look(board);
    const held = ghosts(board);
    const reduce = reducedMotion();
    const landed = new Map([...now].map(([name, here]) => [name, settled(board, here)]));
    // How far from where it settles each element was drawn: what its glide has to cover.
    const away = new Map<string, Point>();
    for (const [name, at] of landed) {
      const then = was.get(name);
      if (then) away.set(name, { x: then.glided.x - at.x, y: then.glided.y - at.y });
    }
    for (const [name, here] of now) {
      if (held.has(name)) continue;
      const by = away.get(name);
      const at = landed.get(name) ?? { x: 0, y: 0 };
      if (!by) {
        // A newcomer beside something already here fades in; a whole new line comes in whole.
        if (here.carrier && was.has(here.carrier)) fadeIn(here.element);
        continue;
      }
      // A glide still on its way to where the element settles carries on undisturbed.
      const going = running.get(here.element);
      if (going?.animation.playState === "running" && near(going.at, at)) continue;
      // A Stop that moves carries its chips: each slides only by its own part of the move.
      const carried = (here.carrier && away.get(here.carrier)) || { x: 0, y: 0 };
      const own = { x: by.x - carried.x, y: by.y - carried.y };
      if (!reduce) slide(here.element, own, at);
      // With reduced motion what moved fades in where it lands rather than sliding there.
      else if (!near(own, { x: 0, y: 0 })) fadeIn(here.element);
    }
    for (const [name, then] of was) {
      if (now.has(name) || then.element.isConnected) continue;
      // Gone from beside what stays: it fades where it was. A line that went goes whole.
      const stayed =
        then.element.hasAttribute(GLIDE_GHOST) || now.has(then.carrier ?? "");
      if (stayed) fadeOut(board, then);
    }
  });
}
