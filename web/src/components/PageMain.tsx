import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { crossFade, easingCurve, motionToken, reducedMotion } from "../motion";

/**
 * A page's content under its TopBar, scrolling on its own (Home, a Workspace's board on a phone,
 * Settings). While a notice shows in the TopBar's slot it lies over the top of this content, so
 * nothing shifts as it comes (design language 1.6, rule 3); the content gains room at its top as
 * tall as what the notice covers, so the Owner can scroll it out from under the notice (ticket
 * 227). `className` adds to its own, as Home's `relative isolate` for its wash does.
 */
export function PageMain({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const scroller = useRef<HTMLElement>(null);
  useNoticeRoom(scroller);
  return (
    <main
      ref={scroller}
      className={cn(
        "flex-1 overflow-y-auto p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]",
        className,
      )}
    >
      {children}
    </main>
  );
}

/**
 * Keeps room at the top of `scroller` as tall as the part of it the TopBar's notices cover (ticket
 * 227). As the room grows, the content is scrolled by as much, so nothing moves by itself; it can
 * then be scrolled down into the room. As it shrinks, the content is scrolled to where the room
 * ends before the room goes, gliding there at `open` if the Owner was within it, so nothing
 * shifts (rules 1 and 3); under reduced motion it cross-fades there instead (rule 8). A glide
 * the Owner interrupts leaves the room until they scroll past it.
 *
 * The room is padding, set on the element itself: added at the top, and at the bottom as much as
 * the content needs to be scrolled that far when it is shorter than the screen. Its height is
 * also `--notice-room` on the element, which a landing row's scroll margin adds (`land`).
 */
function useNoticeRoom(scroller: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const box = scroller.current;
    const slot = box?.parentElement?.querySelector<HTMLElement>("[data-notice-slot]");
    if (!box || !slot) return;
    const style = getComputedStyle(box);
    const base = {
      top: Number.parseFloat(style.paddingTop) || 0,
      bottom: Number.parseFloat(style.paddingBottom) || 0,
    };
    let room = 0;
    let glide: number | undefined;
    let trim: number | undefined;
    let fade: Animation | undefined;

    /** How far the notices showing now reach down over the content. */
    const covered = (): number => {
      const showing = [...slot.children].filter(
        (notice): notice is HTMLElement =>
          notice instanceof HTMLElement && notice.dataset.state !== "closed",
      );
      if (showing.length === 0) return 0;
      // Laid-out places, not drawn ones, so a notice sliding in counts as where it lands.
      const reach = Math.max(...showing.map((n) => n.offsetTop + n.offsetHeight));
      const top = slot.getBoundingClientRect().top + reach;
      return Math.max(0, Math.ceil(top - box.getBoundingClientRect().top));
    };

    /**
     * Where the content ends, from the top of what scrolls, without the padding below it. What
     * lies over the content out of its flow (Home's wash, an empty state leaving) is not content:
     * the room never moves it.
     */
    const contentEnd = (): number => {
      const ends = [...box.children]
        .filter((child) => getComputedStyle(child).position !== "absolute")
        .map((child) => child.getBoundingClientRect().bottom);
      return (
        Math.max(box.getBoundingClientRect().top, ...ends) -
        box.getBoundingClientRect().top +
        box.scrollTop
      );
    };

    /** Sets the room to `next`, scrolling the content by as much, so it stays where it is drawn. */
    const setRoom = (next: number) => {
      // All read before anything changes, so no layout runs in between.
      const scrolled = box.scrollTop;
      const target = Math.max(0, scrolled + next - room);
      const end = contentEnd() - room + next;
      /** The padding below that lets the content be scrolled to `to`. */
      const roomBelow = (to: number) =>
        Math.max(base.bottom, box.clientHeight + to - end);
      // The scroll moves with room enough below for where it is and where it goes, so the
      // browser never clamps it, which would count as the content moving (rule 3). Then the
      // room below is what content shorter than the screen needs to reach the room's end.
      box.style.paddingTop = next > 0 ? `${base.top + next}px` : "";
      // A landing (`landOn`, the `land` class) clears the notice too.
      box.style.setProperty("--notice-room", next > 0 ? `${next}px` : "");
      box.style.paddingBottom = `${roomBelow(Math.max(scrolled, target))}px`;
      box.scrollTop = target;
      room = next;
      // The browser counts room below taken away in the same frame as a shift, so it goes two
      // frames later, once the scroll has been drawn.
      const below = next > 0 ? roomBelow(target) : base.bottom;
      if (trim !== undefined) cancelAnimationFrame(trim);
      trim = requestAnimationFrame(() => {
        trim = requestAnimationFrame(() => {
          trim = undefined;
          box.style.paddingBottom = below > base.bottom ? `${below}px` : "";
        });
      });
    };

    const stopGlide = () => {
      if (glide !== undefined) cancelAnimationFrame(glide);
      glide = undefined;
    };

    /** Scrolls to `to` at the `open` token, then lets the room shrink to what is wanted. */
    const glideTo = (to: number) => {
      const from = box.scrollTop;
      const { duration, easing } = motionToken("open");
      const curve = easingCurve(easing);
      const start = performance.now();
      const step = (now: number) => {
        const t = duration > 0 ? Math.min(1, (now - start) / duration) : 1;
        box.scrollTop = from + (to - from) * curve(t);
        if (t < 1) glide = requestAnimationFrame(step);
        else {
          glide = undefined;
          update();
        }
      };
      glide = requestAnimationFrame(step);
    };

    const update = () => {
      const wanted = covered();
      if (wanted >= room) {
        stopGlide();
        if (wanted > room) setRoom(wanted);
        return;
      }
      // The room shrinks without moving the content only once it is scrolled past what goes.
      const goes = room - wanted;
      if (box.scrollTop >= goes - 0.5) {
        setRoom(wanted);
        return;
      }
      if (glide !== undefined || fade?.playState === "running") return;
      if (reducedMotion()) {
        fade = crossFade(box, () => setRoom(wanted));
        if (!fade) setRoom(wanted);
      } else glideTo(goes);
    };

    // The Owner's own scroll takes over from a glide, and leaves the room until they pass it.
    const takeOver = () => {
      if (glide === undefined) return;
      stopGlide();
    };
    const onScroll = () => {
      if (glide === undefined && covered() < room) update();
    };

    update();
    const sizes = new ResizeObserver(update);
    sizes.observe(slot);
    sizes.observe(box);
    // A notice starting to leave says so before its size changes.
    const states = new MutationObserver(update);
    states.observe(slot, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
    box.addEventListener("scroll", onScroll, { passive: true });
    box.addEventListener("wheel", takeOver, { passive: true });
    box.addEventListener("touchstart", takeOver, { passive: true });
    return () => {
      sizes.disconnect();
      states.disconnect();
      stopGlide();
      if (trim !== undefined) cancelAnimationFrame(trim);
      box.removeEventListener("scroll", onScroll);
      box.removeEventListener("wheel", takeOver);
      box.removeEventListener("touchstart", takeOver);
    };
  }, [scroller]);
}
