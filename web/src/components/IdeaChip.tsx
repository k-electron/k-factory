import { useDraggable } from "@dnd-kit/core";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Idea } from "../api";
import type { BoardLine } from "../metro";
import { FlowDot } from "./FlowDot";

/** The chip's line: the Idea's Flow, or null in the Idea queue and at Done, which stay uncoloured. */
type ChipFlow = Pick<BoardLine, "name" | "color"> | null;

const CHIP =
  "h-auto min-h-8 w-full justify-start gap-1.5 whitespace-normal py-1 text-left font-normal text-xs leading-snug wrap-anywhere";

/**
 * One Idea on the Metro line (#95): a dot in its Flow's colour, its title, and a dot while its
 * Session runs. Tapping it opens the Idea's sheet, where its Routes and the Stage picker are.
 * The chip itself is what is dragged (#96): pressed and moved with a mouse, or held a moment on
 * a phone, so a quick swipe still scrolls. Nothing else on the chip asks for room: no menu, no
 * handle. Its name is the title; its Flow, and Running, are its description, so colour is never
 * the only sign.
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
  flow: ChipFlow;
  running: boolean;
  /** Whether a Session of this Done Idea is still open (#84). */
  finished: boolean;
  /** Whether this is the Idea whose Session is open beside the line. */
  current?: boolean;
  onOpen: () => void;
}) {
  const element = useRef<HTMLButtonElement | null>(null);
  const descriptionId = useId();
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: idea.id });
  const description = [flow?.name, running && "Running", finished && "Finished"]
    .filter(Boolean)
    .join(", ");
  // The current Idea is scrolled into sight, wherever it sits on the line.
  useEffect(() => {
    if (current) element.current?.scrollIntoView({ block: "nearest" });
  }, [current]);
  return (
    <Button
      ref={(node) => {
        element.current = node;
        setNodeRef(node);
      }}
      variant="outline"
      size="sm"
      aria-label={idea.title}
      aria-describedby={description ? descriptionId : undefined}
      aria-current={current || undefined}
      onClick={onOpen}
      onContextMenu={(event) => event.preventDefault()}
      {...listeners}
      className={cn(
        CHIP,
        "touch-manipulation select-none [-webkit-touch-callout:none] aria-[current=true]:ring-2 aria-[current=true]:ring-primary",
        isDragging && "opacity-40",
      )}
    >
      <ChipFace idea={idea} flow={flow} running={running} finished={finished}>
        {description ? (
          <span id={descriptionId} className="sr-only">
            {description}
          </span>
        ) : null}
      </ChipFace>
    </Button>
  );
}

/** The chip as it rides under the finger or pointer while dragged. */
export function DraggedChip({ idea, flow }: { idea: Idea; flow: ChipFlow }) {
  return (
    <div
      className={cn(
        CHIP,
        "flex items-center rounded-md border bg-background px-3 shadow-lg ring-2 ring-ring/50",
      )}
    >
      <ChipFace idea={idea} flow={flow} running={false} finished={false} />
    </div>
  );
}

function ChipFace({
  idea,
  flow,
  running,
  finished,
  children,
}: {
  idea: Idea;
  flow: ChipFlow;
  running: boolean;
  finished: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      {flow ? <FlowDot color={flow.color} /> : null}
      <span className="min-w-0 flex-1">{idea.title}</span>
      {children}
      {running || finished ? (
        // Filled while a Session runs; a ring once the Idea is Done and its Session is kept (#84).
        <span
          className="size-2 shrink-0 rounded-full bg-status-live data-finished:bg-transparent data-finished:ring-2 data-finished:ring-status-live"
          data-finished={finished || undefined}
        />
      ) : null}
    </>
  );
}
