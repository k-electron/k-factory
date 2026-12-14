import { type RefObject, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** The underline's drawn width, scaled to the tab's: a transform, so it slides without layout. */
const UNDERLINE_WIDTH = 100;

/**
 * A line Tabs' selected underline (Primer's underline nav, ticket 241): one bar in `colour` that
 * slides and stretches to the tab the Owner picks by transform, at `open`, and follows its tab if
 * the tab's width changes. The Flow tabs draw it in the shown Flow's colour, Settings' tabs
 * (ticket 359) in `foreground`. Under reduced motion it gives way to each tab's own underline,
 * which cross-fades.
 */
export function TabUnderline({
  list,
  colour,
}: {
  list: RefObject<HTMLDivElement | null>;
  colour: string;
}) {
  const [place, setPlace] = useState<{ x: number; y: number; width: number }>();
  const placed = place !== undefined;
  // It slides only once its first place is drawn, so it never slides in from the corner.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!placed || ready) return;
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, [placed, ready]);
  const measure = useCallback(() => {
    const tab = list.current?.querySelector<HTMLElement>(
      '[role="tab"][data-state="active"]',
    );
    if (!tab) return;
    // Where each tab's own underline sits: 2 px tall, 1 px below the tab, inside the bar,
    // which clips anything hanging below its edge.
    const next = {
      x: tab.offsetLeft,
      y: tab.offsetTop + tab.offsetHeight + 1,
      width: tab.offsetWidth,
    };
    setPlace((now) =>
      now && now.x === next.x && now.y === next.y && now.width === next.width
        ? now
        : next,
    );
  }, [list]);
  // Measured again after every draw: a tab that comes or goes moves the shown one.
  useLayoutEffect(measure);
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(root);
    for (const tab of root.querySelectorAll('[role="tab"]')) observer.observe(tab);
    return () => observer.disconnect();
  }, [list, measure]);
  return (
    <span
      aria-hidden
      data-slot="tab-underline"
      className={cn(
        "pointer-events-none absolute top-0 left-0 h-0.5 origin-left motion-reduce:hidden",
        // It takes its first place where it is, then slides from tab to tab.
        ready &&
          "transition-[transform,background-color] duration-(--motion-open-duration) ease-(--motion-open-easing)",
      )}
      style={{
        width: UNDERLINE_WIDTH,
        backgroundColor: colour,
        visibility: placed ? undefined : "hidden",
        transform: place
          ? `translate(${place.x}px, ${place.y}px) scaleX(${place.width / UNDERLINE_WIDTH})`
          : undefined,
      }}
    />
  );
}
