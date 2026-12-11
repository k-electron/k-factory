import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePresence } from "./presence";

/**
 * Go to latest (ticket 235, design language 3.8): floating at the bottom right of the reading
 * column, over the conversation and pushing nothing, it brings the Owner back to the latest
 * turn in one tap. It rises a few pixels as it fades in at `open` and fades out at `close`.
 *
 * With something new below it carries an accent dot and a soft accent glow (ADR 0045). The glow
 * is a static shadow on a layer of its own that fades by opacity, never an animated shadow, and
 * the dot sits on the pill's corner, so lighting it moves nothing. Its name then says so, and a
 * polite status says "New turns below" once each time; no count (principle 3).
 */
export function GoToLatest({
  shows,
  newBelow,
  onGo,
}: {
  shows: boolean;
  newBelow: boolean;
  onGo: () => void;
}) {
  const { shown, leaving } = usePresence(shows ? true : null);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10">
      <div className="relative mx-auto max-w-3xl px-3">
        {shown ? (
          <div
            data-state={leaving ? "closed" : "open"}
            inert={leaving}
            className="pointer-events-auto absolute right-3 bottom-full mb-3 data-[state=closed]:animate-[motion-fade-out_var(--motion-close-duration)_var(--motion-close-easing)_forwards] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-1 data-[state=open]:duration-(--motion-open-duration) data-[state=open]:ease-(--motion-open-easing)"
          >
            <span
              aria-hidden
              data-new-glow
              className={cn(
                "absolute inset-0 rounded-full opacity-0 shadow-[0_0_14px_3px_color-mix(in_oklab,var(--primary)_45%,transparent)] transition-opacity duration-(--motion-open-duration) ease-(--motion-open-easing)",
                newBelow && "opacity-100",
              )}
            />
            <Button
              variant="outline"
              aria-label={newBelow ? "Go to latest, new turns below" : "Go to latest"}
              className="relative h-9 rounded-full bg-background pointer-coarse:h-11 dark:bg-background dark:hover:bg-accent"
              onClick={onGo}
            >
              <ArrowDown />
              Go to latest
              <span
                aria-hidden
                data-new-dot
                className={cn(
                  "absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-primary opacity-0 ring-2 ring-background transition-opacity duration-(--motion-open-duration) ease-(--motion-open-easing)",
                  newBelow && "opacity-100",
                )}
              />
            </Button>
          </div>
        ) : null}
        {/* Room for the note over the Compose field, sized as it is, so Go to latest sits 12 px
            above it whether or not it shows (ticket 234's foot). Never drawn, and its height
            never changes, so Go to latest coming and going moves nothing. */}
        <div aria-hidden className="invisible border-t py-1 text-sm">
          {" "}
        </div>
      </div>
      {/* Always there, so a reader hears it as its words arrive, once each time. */}
      <p role="status" className="sr-only">
        {shows && newBelow ? "New turns below" : ""}
      </p>
    </div>
  );
}
