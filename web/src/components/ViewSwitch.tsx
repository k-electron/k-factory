import { MessagesSquare, SquareTerminal } from "lucide-react";
import { type CSSProperties, type RefObject, useEffect, useRef, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { motionToken, reducedMotion } from "../motion";
import { isSessionView, type SessionView } from "../route";
import { useShortcut } from "../useShortcut";
import { Callout } from "./Callout";

/**
 * The switch between a Session's Chat view and its TUI view (tickets 141 and 814): Chat and TUI
 * in words with their icons, at the target size, in a pill that floats at the top right under the
 * TopBar, the same place in both views (ADR 0069). The chosen view's fill glides to the other on
 * a switch, at the open timing, and cross-fades under reduced motion (ADR 0029). V switches on a fine
 * pointer's keyboard, unless `keyless` (the design page's specimen, where nothing acts). `error`
 * says why the Compose field's draft didn't go into the TUI on the last switch (ticket 144).
 */
export function ViewSwitch({
  view,
  onChange,
  error,
  under,
  keyless,
  className,
}: {
  view: SessionView;
  onChange: (view: SessionView) => void;
  error?: string;
  /** The Session's notices it floats under, if any: it lies below them, and below the TopBar's own, while one shows. */
  under?: RefObject<HTMLElement | null>;
  /** No V shortcut: for a specimen, so a key on the design page switches no Session's view. */
  keyless?: boolean;
  /** Where it floats: the Session's page places it at the top right. */
  className?: string;
}) {
  // V switches to the other view on a fine pointer's keyboard (ticket 186).
  const viewKey = useShortcut(
    "view",
    keyless ? undefined : () => onChange(view === "chat" ? "tui" : "chat"),
  );
  // Under reduced motion nothing slides (ADR 0029): the thumb isn't drawn, and the chosen item's
  // own fill cross-fades to the other at the close timing.
  const pill = useRef<HTMLDivElement>(null);
  const below = useBelow(under, pill);
  const item = cn(
    "relative z-10 gap-1.5 rounded-full px-3 text-muted-foreground hover:bg-transparent hover:text-foreground",
    "data-[spacing=0]:rounded-full data-[spacing=0]:first:rounded-full data-[spacing=0]:last:rounded-full",
    "data-[state=on]:text-accent-foreground motion-safe:data-[state=on]:bg-transparent!",
    "motion-reduce:transition-[color,background-color] motion-reduce:duration-(--motion-close-duration) motion-reduce:ease-(--motion-close-easing)",
  );
  return (
    <div
      ref={pill}
      data-slot="view-switch"
      className={cn(
        "pointer-events-auto rounded-full border bg-shade-raised p-0.5 shadow-floating",
        className,
      )}
      style={below}
    >
      <Callout error={error}>
        <ToggleGroup
          type="single"
          aria-label="View"
          className="relative grid grid-cols-2 rounded-full"
          value={view}
          // Radix sends "" when the chosen item is pressed again: the view stays.
          onValueChange={(value) => isSessionView(value) && onChange(value)}
        >
          {/* The chosen view's fill, under the words: it moves by transform alone. */}
          <span
            aria-hidden
            data-slot="view-switch-thumb"
            className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-accent transition-[transform] duration-(--motion-open-duration) ease-(--motion-open-easing) motion-reduce:hidden"
            style={{ transform: view === "tui" ? "translateX(100%)" : "none" }}
          />
          <ToggleGroupItem value="chat" aria-keyshortcuts={viewKey} className={item}>
            <MessagesSquare /> Chat
          </ToggleGroupItem>
          <ToggleGroupItem value="tui" aria-keyshortcuts={viewKey} className={item}>
            <SquareTerminal /> TUI
          </ToggleGroupItem>
        </ToggleGroup>
      </Callout>
    </div>
  );
}

/**
 * How far below its place the switch lies: the height of the notices it floats under, so it never
 * covers one. It moves by transform alone, gliding down as a notice comes and back up as it goes,
 * so nothing jumps and the browser counts no layout shift (design language 1.6 rules 3 and 4).
 * Under reduced motion nothing slides (ADR 0029): it fades in where it lands.
 */
/** The notice slot of the TopBar over the page the pill floats in: the nearest one up the tree. */
function topBarNotices(from: HTMLElement | null): HTMLElement | null {
  for (let at = from?.parentElement; at; at = at.parentElement) {
    const slot = at.querySelector<HTMLElement>("[data-notice-slot]");
    if (slot) return slot;
  }
  return null;
}

function useBelow(
  under: RefObject<HTMLElement | null> | undefined,
  pill: RefObject<HTMLElement | null>,
): CSSProperties {
  const [by, setBy] = useState(0);
  useEffect(() => {
    const notices = under?.current;
    if (!notices) return;
    // The TopBar's own notice slot (Limited, Can't reach the Host) floats over the same top edge
    // (TopBar.tsx), so the pill lies below whichever of the two is taller.
    const bands = [notices, topBarNotices(pill.current)].filter((band) => band !== null);
    const measure = () => setBy(Math.max(...bands.map((band) => band.offsetHeight)));
    const observer = new ResizeObserver(measure);
    for (const band of bands) observer.observe(band);
    return () => observer.disconnect();
  }, [under, pill]);
  const reduce = reducedMotion();
  const was = useRef(by);
  useEffect(() => {
    if (was.current === by) return;
    was.current = by;
    if (!reduce) return;
    const { duration, easing } = motionToken("close");
    pill.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing });
  }, [by, reduce, pill]);
  return {
    transform: by ? `translateY(${by}px)` : undefined,
    transition: reduce
      ? undefined
      : "transform var(--motion-open-duration) var(--motion-open-easing)",
  };
}
