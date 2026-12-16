import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { GLIDE_SCREENS, glideFrom } from "./follow";
import { crossFade, drawnBelow, motionToken, reducedMotion } from "./motion";
import { goToBy } from "./pageSections";

/**
 * Going to a place on a long page by its address (ticket 266): `/settings/design#3.10` opens
 * with section 3.10 at the top, under the page's sticky bar, where the page's first content sits
 * when it opens. Going there from the page glides within two screens and cross-fades past them
 * (design language 1.6), and replaces the address rather than adding to history, so Back and Up
 * still leave the page in one step (3.1).
 */

/** The id a page address's fragment names, `#3.10` naming `3.10`. */
const placeIn = (hash: string): string => decodeURIComponent(hash.replace(/^#/, ""));

export interface PageParts {
  /** What scrolls. */
  scroller: RefObject<HTMLElement | null>;
  /** The bar that stays at its top. */
  bar: RefObject<HTMLElement | null>;
  /** What scrolls under the bar and moves as a whole: each place in it has an id. */
  content: RefObject<HTMLElement | null>;
  /** Room after the content, kept just tall enough for its last place to reach the top. */
  end: RefObject<HTMLElement | null>;
  /**
   * Draws the whole page at once, for a page that draws its parts one by one: a place not drawn
   * yet is drawn before the page goes there, so an address never goes nowhere (issues 407, 509).
   */
  drawAll?: () => void;
}

/**
 * Takes the page to the address it opened at, and to one typed in while it shows; returns the
 * way to go to a place from the page itself, by its id. A place is an element with an id inside
 * `content`; the end keeps room after the last `section` with one.
 */
export function useGoToSection({
  scroller,
  bar,
  content,
  end,
  drawAll,
}: PageParts): (id: string) => void {
  const glide = useRef<Animation | undefined>(undefined);
  const fade = useRef<Animation | undefined>(undefined);
  // Where a cross-fade running now lands, so a second pick during it lands there instead.
  const landing = useRef("");

  /** The scroll that would put `place` where the content starts, however far that is. */
  const reach = useCallback(
    (place: Element): number | undefined => {
      const box = scroller.current;
      const top = bar.current;
      const all = content.current;
      if (!box || !top || !all) return undefined;
      const room = Number.parseFloat(getComputedStyle(all).paddingTop) || 0;
      return (
        box.scrollTop +
        place.getBoundingClientRect().top -
        drawnBelow(all) -
        top.getBoundingClientRect().bottom -
        room
      );
    },
    [scroller, bar, content],
  );

  /**
   * Draws the page whole first when `id` names a place not drawn yet, or one the page can't
   * scroll far enough to reach until what follows it is drawn: on a busy phone a tap can come
   * before the parts below have drawn, and the scroll would stop short of the place (issue 686).
   */
  const drawFirst = useCallback(
    (id: string) => {
      if (!id || !drawAll) return;
      const place = document.getElementById(id);
      const box = scroller.current;
      const at = place ? reach(place) : undefined;
      const short = !!box && at !== undefined && at > box.scrollHeight - box.clientHeight;
      if (!place || short) flushSync(drawAll);
    },
    [drawAll, scroller, reach],
  );

  /** The scroll that puts `id` where the content starts, or nothing for no such place. */
  const placeOf = useCallback(
    (id: string): number | undefined => {
      const box = scroller.current;
      const place = id ? document.getElementById(id) : null;
      if (!box || !place || !content.current?.contains(place)) return undefined;
      const at = reach(place);
      if (at === undefined) return undefined;
      return Math.min(box.scrollHeight - box.clientHeight, Math.max(0, at));
    },
    [scroller, content, reach],
  );

  // The end keeps room for the last place to reach the top, as the page or the screen resizes.
  useLayoutEffect(() => {
    const box = scroller.current;
    const all = content.current;
    const room = end.current;
    if (!box || !all || !room) return;
    const keepRoom = () => {
      const last = [...all.querySelectorAll("section[id]")].at(-1);
      const at = last && reach(last);
      if (at === undefined) return;
      const most = box.scrollHeight - room.offsetHeight - box.clientHeight;
      room.style.height = `${Math.max(0, Math.ceil(at - most))}px`;
    };
    keepRoom();
    const watch = new ResizeObserver(keepRoom);
    watch.observe(box);
    watch.observe(all);
    return () => watch.disconnect();
  }, [scroller, content, end, reach]);

  // The address the page opened at, and one typed in while it shows, land at once: the page is
  // what arrives, and its own crossing over is the motion.
  useLayoutEffect(() => {
    const land = () => {
      const id = placeIn(window.location.hash);
      drawFirst(id);
      const at = placeOf(id);
      if (at === undefined || !scroller.current) return;
      glide.current?.cancel();
      scroller.current.scrollTop = at;
    };
    land();
    window.addEventListener("hashchange", land);
    return () => window.removeEventListener("hashchange", land);
  }, [placeOf, scroller, drawFirst]);

  return useCallback(
    (id: string) => {
      drawFirst(id);
      const box = scroller.current;
      const all = content.current;
      const at = placeOf(id);
      if (!box || !all || at === undefined) return;
      window.history.replaceState(window.history.state, "", `#${encodeURI(id)}`);
      // Reading and the keyboard carry on from the place, as a link within a page does: from
      // its own link, where it has one (a section's heading).
      document
        .getElementById(id)
        ?.querySelector<HTMLElement>(`a[href="#${id}"]`)
        ?.focus({ preventScroll: true });
      landing.current = id;
      if (fade.current?.playState === "running") return;
      const way = goToBy(at - box.scrollTop, box.clientHeight, reducedMotion());
      if (way === "cross-fade") {
        fade.current = crossFade(all, () => {
          glide.current?.cancel();
          box.scrollTop = placeOf(landing.current) ?? box.scrollTop;
        });
        return;
      }
      const drawn = drawnBelow(all);
      const was = box.scrollTop;
      box.scrollTop = at;
      const from = glideFrom(drawn, box.scrollTop - was, box.clientHeight, GLIDE_SCREENS);
      glide.current?.cancel();
      glide.current = undefined;
      if (Math.abs(from) < 0.5) return;
      const { duration, easing } = motionToken("open");
      if (duration <= 0) return;
      glide.current = all.animate(
        [{ transform: `translateY(${from}px)` }, { transform: "none" }],
        { duration, easing },
      );
    },
    [placeOf, scroller, content, drawFirst],
  );
}
