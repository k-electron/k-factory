import { useDraggable } from "@dnd-kit/core";
import { CloudUpload, CornerDownRight, Gauge, Lock, TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SessionAttention } from "../../../src/shared/api.ts";
import { isLocked, waitingOnWords } from "../../../src/shared/waiting.ts";
import type { Idea } from "../api";
import { ATTENTION_ICONS, ATTENTION_WORDS } from "../attention";
import { childCountWords } from "../children";
import { NOT_APPLIED_CHIP, NOT_SYNCED_CHIP, unknownStageWords } from "../githubStatus";
import { CONTEXT_LINES, contextWords } from "../meters";
import type { BoardLine } from "../metro";
import { useMoveAnimation } from "../moveAnimation";
import { pickerValueOf, type RouteWords } from "../place";
import { ticketCount } from "../tickets";
import { FlowDot } from "./FlowDot";
import { LEVEL_TEXT, levelOf } from "./Meter";
import { RouteLabel } from "./RouteLabel";

/** The chip's line: the Idea's Flow, or null in the Idea queue and at Done, which stay uncoloured. */
type ChipFlow = Pick<BoardLine, "name" | "color"> | null;

const CHIP =
  "h-auto min-h-8 w-full justify-start gap-1.5 whitespace-normal py-1 text-left font-normal text-xs leading-snug wrap-anywhere";

/**
 * One Idea on the Metro line (#95): a dot in its Flow's colour, its title, and a dot while its
 * Session runs. Tapping it opens the Idea's sheet, where its Routes and the Stage picker are.
 * The chip itself is what is dragged (#96): pressed and moved with a mouse, or held a moment on
 * a phone, so a quick swipe still scrolls. Nothing else on the chip asks for room: no menu, no
 * handle. Its name is the title; its Flow, Running, and how it stands with GitHub are its
 * description, so colour and icons are never the only sign.
 */
export function IdeaChip({
  idea,
  flow,
  running,
  finished,
  attention = null,
  context = null,
  current = false,
  parentTitle,
  onOpen,
}: {
  idea: Idea;
  flow: ChipFlow;
  /** The title of the Idea this one is a child of (#91). */
  parentTitle?: string;
  running: boolean;
  /** Whether a Session of this Done Idea is still open (#84). */
  finished: boolean;
  /** What its Sessions need from the Owner (#5). */
  attention?: SessionAttention | null;
  /** The fullest context fill of its running Sessions, in percent (ticket 167). */
  context?: number | null;
  /** Whether this is the Idea whose Session is open beside the line. */
  current?: boolean;
  onOpen: () => void;
}) {
  const element = useRef<HTMLButtonElement | null>(null);
  const descriptionId = useId();
  const locked = isLocked(idea);
  // A child waiting on another decision can't be Moved, so it can't be picked up either (#91).
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: idea.id,
    disabled: locked,
  });
  useMoveAnimation(element, idea.id, pickerValueOf(idea), isDragging);
  const description = [
    flow?.name,
    parentTitle && `Child of ${parentTitle}`,
    locked && `Waits on ${waitingOnWords(idea)}`,
    attention && ATTENTION_WORDS[attention],
    contextChipWords(context),
    running && "Running",
    finished && "Finished",
    idea.unknownStage && unknownStageWords(idea.unknownStage),
    idea.unsynced && NOT_SYNCED_CHIP,
    idea.notApplied.length > 0 && NOT_APPLIED_CHIP,
    ticketCount(idea.tickets)?.long,
    childCountWords(idea.children),
  ]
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
      // Where a failed drop of it says why (ticket 205).
      data-idea={idea.id}
      // Its place, then how to pick it up from the keyboard (#97).
      aria-describedby={[description && descriptionId, attributes["aria-describedby"]]
        .filter(Boolean)
        .join(" ")}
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
      <ChipFace
        idea={idea}
        flow={flow}
        running={running}
        finished={finished}
        attention={attention}
        context={context}
        parentTitle={parentTitle}
      >
        {description ? (
          <span id={descriptionId} className="sr-only">
            {description}
          </span>
        ) : null}
      </ChipFace>
    </Button>
  );
}

/**
 * The chip as it rides under the finger or pointer while dragged, lifted off the line, saying
 * what a drop where it is would do (#94).
 */
export function DraggedChip({
  idea,
  flow,
  words,
}: {
  idea: Idea;
  flow: ChipFlow;
  /** What the drop would do; none over no stop that takes it. */
  words: RouteWords | undefined;
}) {
  // Anchored at the bottom of the chip's own box, so it grows up, away from the finger.
  return (
    <div className="relative size-full">
      <div className="absolute bottom-0 left-0 grid w-max max-w-64 justify-items-start gap-1">
        {words ? (
          <p className="rounded-md border bg-popover px-2 py-0.5 text-popover-foreground text-xs shadow-md">
            <RouteLabel words={words} />
          </p>
        ) : null}
        <div
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            CHIP,
            "w-max max-w-64 rotate-2 scale-105 bg-popover shadow-lg ring-2 ring-ring/50 dark:bg-popover",
          )}
        >
          <ChipFace idea={idea} flow={flow} running={false} finished={false} />
        </div>
      </div>
    </div>
  );
}

function ChipFace({
  idea,
  flow,
  running,
  finished,
  attention = null,
  context = null,
  parentTitle,
  children,
}: {
  idea: Idea;
  flow: ChipFlow;
  running: boolean;
  finished: boolean;
  attention?: SessionAttention | null;
  context?: number | null;
  parentTitle?: string;
  children?: ReactNode;
}) {
  return (
    <>
      {flow ? <FlowDot color={flow.color} /> : null}
      <span className="min-w-0 flex-1">
        {idea.title}
        <TicketCount idea={idea} />
        <ChildLines idea={idea} parentTitle={parentTitle} />
        <ContextLine context={context} />
      </span>
      {isLocked(idea) ? (
        <Lock aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      ) : null}
      {idea.unsynced ? (
        <CloudUpload aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      ) : null}
      {idea.unknownStage || idea.notApplied.length > 0 ? (
        <TriangleAlert aria-hidden className="size-3.5 shrink-0 text-destructive" />
      ) : null}
      {children}
      {attention ? <AttentionIcon attention={attention} /> : null}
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

/** "3 of 7 done" under the title, once the Idea has Tickets (#90); said in the description. */
function TicketCount({ idea }: { idea: Idea }) {
  const count = ticketCount(idea.tickets);
  if (!count) return null;
  return (
    <span aria-hidden className="block text-muted-foreground text-xs">
      {count.short}
    </span>
  );
}

/**
 * Under the title (#91): how many of its children are done, and the parent a child belongs to.
 * Both are said in the description.
 */
function ChildLines({ idea, parentTitle }: { idea: Idea; parentTitle?: string }) {
  const count = childCountWords(idea.children);
  return (
    <>
      {count ? (
        <span aria-hidden className="block text-muted-foreground text-xs">
          {count}
        </span>
      ) : null}
      {parentTitle ? (
        <span
          aria-hidden
          className="flex items-center gap-1 text-muted-foreground text-xs"
        >
          <CornerDownRight className="size-3 shrink-0" />
          {parentTitle}
        </span>
      ) : null}
    </>
  );
}

/** The chip's words for context fill: only from its first line, 15% (ticket 167). */
function contextChipWords(context: number | null): string | null {
  const words = contextWords(context);
  return words ? `Context ${context}%, ${words.toLowerCase()}` : null;
}

/**
 * Under the title, once a running Session's context passes its first line (ticket 167): the
 * fill and what it asks, in its level's colour; said in the description.
 */
function ContextLine({ context }: { context: number | null }) {
  const words = contextWords(context);
  if (!words) return null;
  return (
    <span
      aria-hidden
      className={cn(
        "flex items-center gap-1 text-xs",
        LEVEL_TEXT[levelOf(context, CONTEXT_LINES)],
      )}
    >
      <Gauge className="size-3 shrink-0" />
      {context}% · {words}
    </span>
  );
}

/** What the Idea's Session needs from the Owner, as an icon its description words (#5). */
function AttentionIcon({ attention }: { attention: SessionAttention }) {
  const Icon = ATTENTION_ICONS[attention];
  return <Icon aria-hidden className="size-3.5 shrink-0 text-status-attention" />;
}
