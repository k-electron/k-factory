import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { Idea } from "../api";

/**
 * One Idea on the Metro line (#95): its title, with a dot while its Session runs. Tapping it
 * opens the Idea's sheet, where its Routes and the Stage picker are. Nothing else on the chip
 * asks for room: no menu, no handle. Its name is the title; Running is its description.
 */
export function IdeaChip({
  idea,
  running,
  finished,
  current = false,
  onOpen,
}: {
  idea: Idea;
  running: boolean;
  /** Whether a Session of this Done Idea is still open (#84). */
  finished: boolean;
  /** Whether this is the Idea whose Session is open beside the line. */
  current?: boolean;
  onOpen: () => void;
}) {
  const element = useRef<HTMLButtonElement>(null);
  const status = useId();
  const said = [running && "Running", finished && "Finished"].filter(Boolean).join(", ");
  // The current Idea is scrolled into sight, wherever it sits on the line.
  useEffect(() => {
    if (current) element.current?.scrollIntoView({ block: "nearest" });
  }, [current]);
  return (
    <Button
      ref={element}
      variant="outline"
      size="sm"
      aria-label={idea.title}
      aria-describedby={said ? status : undefined}
      aria-current={current || undefined}
      onClick={onOpen}
      className="h-auto min-h-8 w-full justify-start gap-1.5 whitespace-normal py-1 text-left font-normal text-xs leading-snug wrap-anywhere aria-[current=true]:ring-2 aria-[current=true]:ring-primary"
    >
      <span className="min-w-0 flex-1">{idea.title}</span>
      {said ? (
        // Filled while a Session runs; a ring once the Idea is Done and its Session is kept (#84).
        <span
          className="size-2 shrink-0 rounded-full bg-status-live data-finished:bg-transparent data-finished:ring-2 data-finished:ring-status-live"
          data-finished={finished || undefined}
        >
          <span id={status} className="sr-only">
            {said}
          </span>
        </span>
      ) : null}
    </Button>
  );
}
