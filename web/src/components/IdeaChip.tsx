import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Idea } from "../api";
import { flowDot } from "../flowColor";
import type { BoardLine } from "../metro";

/**
 * One Idea on the Metro line (#95): a dot in its Flow's colour, its title, and a dot while its
 * Session runs. Tapping it opens the Idea's sheet, where its Routes and the Stage picker are.
 * Nothing else on the chip asks for room: no menu, no handle. Its name is the title; its Flow,
 * and Running, are its description, so colour is never the only sign.
 */
export function IdeaChip({
  idea,
  flow,
  running,
  finished,
  current = false,
  onOpen,
}: {
  idea: Idea;
  /** The line the Idea is on; null in the Idea queue. */
  flow: Pick<BoardLine, "name" | "color"> | null;
  running: boolean;
  /** Whether a Session of this Done Idea is still open (#84). */
  finished: boolean;
  /** Whether this is the Idea whose Session is open beside the line. */
  current?: boolean;
  onOpen: () => void;
}) {
  const element = useRef<HTMLButtonElement>(null);
  const status = useId();
  const said = [flow?.name, running && "Running", finished && "Finished"]
    .filter(Boolean)
    .join(", ");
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
      {flow ? (
        <span
          aria-hidden
          className={cn("size-2 shrink-0 rounded-full", flowDot(flow.color))}
        />
      ) : null}
      <span className="min-w-0 flex-1">{idea.title}</span>
      {said ? (
        <span id={status} className="sr-only">
          {said}
        </span>
      ) : null}
      {running || finished ? (
        // Filled while a Session runs; a ring once the Idea is Done and its Session is kept (#84).
        <span
          className="size-2 shrink-0 rounded-full bg-status-live data-finished:bg-transparent data-finished:ring-2 data-finished:ring-status-live"
          data-finished={finished || undefined}
        />
      ) : null}
    </Button>
  );
}
