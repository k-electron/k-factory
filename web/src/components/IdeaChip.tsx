import { useDraggable } from "@dnd-kit/core";
import { CloudUpload, CornerDownRight, Gauge, Lock, TriangleAlert } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SessionAttention } from "../../../src/shared/api.ts";
import { isLocked, waitingOnWords } from "../../../src/shared/waiting.ts";
import type { Idea } from "../api";
import { ATTENTION_ICONS, ATTENTION_WORDS } from "../attention";
import { childCountWords } from "../children";
import { pressHandlers } from "../decoration";
import { NOT_APPLIED_CHIP, NOT_SYNCED_CHIP, unknownStageWords } from "../githubStatus";
import type { Point } from "../glide";
import { CONTEXT_LINES, contextWords } from "../meters";
import type { BoardLine } from "../metro";
import { motionToken, reducedMotion } from "../motion";
import type { RouteWords } from "../place";
import { ticketCount } from "../tickets";
import { WORKING_WORDS } from "../turn";
import { FlowDot } from "./FlowDot";
import { useHostWait, WAITS_FOR_HOST } from "./HostWait";
import { LiveDot } from "./LiveDot";
import { LEVEL_TEXT, levelOf } from "./Meter";
import { RouteLabel } from "./RouteLabel";

/** The chip's line: the Idea's Flow, or null in the Idea queue and at Done, which stay uncoloured. */
type ChipFlow = Pick<BoardLine, "name" | "color"> | null;

/**
 * The Idea whose chip was just dropped and waits, drawn where the Owner let go, for its Move to
 * land (ticket 188). Its chip on the line stays hidden meanwhile, so it never shows at its old
 * Stop.
 */
export const ParkedIdea = createContext<string | undefined>(undefined);

/** The chip of an Idea on the board, by the `data-idea` mark it carries. */
export function chipOf(ideaId: string): Element | null {
  return document.querySelector(`[data-idea="${CSS.escape(ideaId)}"]`);
}

const CHIP =
  "h-auto min-h-8 pointer-coarse:min-h-11 w-full justify-start gap-1.5 whitespace-normal py-1 text-left font-normal text-xs leading-snug wrap-anywhere";

/**
 * One Idea on the Metro line (#95): a dot in its Flow's colour, its title, and a dot while its
 * Session runs. Tapping it opens the Idea's sheet, where its Routes and Move to are.
 * The chip itself is what is dragged (#96): pressed and moved with a mouse, or held a moment on
 * a phone, so a quick swipe still scrolls. Nothing else on the chip asks for room: no menu, no
 * handle. Its name is the title; its Flow, Running, Working, and how it stands with GitHub are
 * its description, so colour and icons are never the only sign.
 */
export function IdeaChip({
  idea,
  flow,
  running,
  working = false,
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
  /** Whether a running Session of it has Claude Code at work on a turn (ticket 354). */
  working?: boolean;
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
  // A Move needs the Host: while it can't be reached a chip isn't picked up, and says so, though
  // it still opens its sheet (ticket 215).
  const waitsForHost = useHostWait().waits;
  // A child waiting on another decision can't be Moved, so it can't be picked up either (#91).
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: idea.id,
    disabled: locked || waitsForHost,
  });
  const parked = useContext(ParkedIdea) === idea.id;
  const description = [
    flow?.name,
    parentTitle && `Child of ${parentTitle}`,
    locked && `Waits on ${waitingOnWords(idea)}`,
    !locked && waitsForHost && WAITS_FOR_HOST,
    attention && ATTENTION_WORDS[attention],
    contextChipWords(context),
    running && "Running",
    running && working && !finished && !attention && WORKING_WORDS,
    finished && "Finished",
    idea.unknownStage && unknownStageWords(idea.unknownStage),
    idea.unsynced && NOT_SYNCED_CHIP,
    idea.notApplied.length > 0 && NOT_APPLIED_CHIP,
    ticketCount(idea.tickets)?.long,
    childCountWords(idea.children),
  ]
    .filter(Boolean)
    .join(", ");
  // A hold that lifts the chip into a drag lets go of its press: from here the chip looks as a
  // dragged chip always has, and the lifted copy carries on from the pressed pose (ticket 242).
  useEffect(() => {
    if (isDragging) element.current?.removeAttribute("data-decor-pressed");
  }, [isDragging]);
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
      // It glides wherever a render moves it on the board (ticket 188).
      data-glide={`idea:${idea.id}`}
      // Its place, then how to pick it up from the keyboard (#97).
      aria-describedby={[
        description && descriptionId,
        !waitsForHost && attributes["aria-describedby"],
      ]
        .filter(Boolean)
        .join(" ")}
      aria-current={current || undefined}
      onClick={onOpen}
      onContextMenu={(event) => event.preventDefault()}
      // A finger presses it in from the first touch (design language 1.5); the drag's own
      // listeners are touch and mouse ones, so the hold to lift it is timed as before.
      {...pressHandlers}
      {...listeners}
      className={cn(
        CHIP,
        "touch-manipulation select-none [-webkit-touch-callout:none] aria-[current=true]:border-foreground aria-[current=true]:bg-accent",
        // It rests on the board; with a mouse it lifts to raised and a Decor glow fades in
        // behind it, until a drag picks it up (tickets 240 and 351, design language 1.5).
        "decor-press shadow-resting",
        !isDragging && "elevation-lift decor-lift",
        isDragging && "opacity-40",
        parked && "invisible",
      )}
    >
      <span aria-hidden className="decor-glow" />
      <ChipFace
        idea={idea}
        flow={flow}
        running={running}
        working={working}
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
  const lifted = useRef<HTMLDivElement>(null);
  // It lifts from the chip's own place into the air over the hover timing (ticket 188).
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, as it is picked up
  useLayoutEffect(() => {
    const chip = lifted.current;
    const home = chipOf(idea.id);
    if (!chip || !home) return;
    if (reducedMotion()) {
      const { duration, easing } = motionToken("close");
      chip.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing });
      return;
    }
    const from = home.getBoundingClientRect();
    const to = chip.getBoundingClientRect();
    const { duration, easing } = motionToken("hover");
    const dx = from.left - to.left;
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    // A finger held it pressed in until now: it lifts from that pose (ticket 242).
    const pressed = Number.parseFloat(getComputedStyle(home).scale) || 1;
    chip.animate(
      [
        { translate: `${dx}px ${dy}px`, rotate: "0deg", scale: `${pressed}` },
        { translate: "0px 0px", rotate: "2deg", scale: "1.05" },
      ],
      { duration, easing },
    );
  }, []);
  // Anchored at the bottom of the chip's own box, so it grows up, away from the finger.
  return (
    <div className="relative size-full">
      <div className="absolute bottom-0 left-0 grid w-max max-w-64 justify-items-start gap-1">
        {words ? (
          <p
            data-drag-hint=""
            className="rounded-md border bg-shade-raised px-2 py-0.5 text-popover-foreground text-xs shadow-floating"
          >
            <RouteLabel words={words} />
          </p>
        ) : null}
        <div
          ref={lifted}
          data-dragged-chip=""
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            CHIP,
            LIFTED,
            "rotate-2 scale-105",
          )}
        >
          <ChipFace idea={idea} flow={flow} running={false} finished={false} />
        </div>
      </div>
    </div>
  );
}

/** How a chip looks off the line: above the page at the dragged level, on the raised face. */
const LIFTED =
  "w-max max-w-64 bg-shade-raised shadow-dragged ring-2 ring-ring/50 dark:bg-shade-raised";

/**
 * A dropped chip, waiting where the Owner let go for its Move to land (ticket 188). It settles
 * from the lifted pose; when the Move lands, the chip on the line slides from here into its
 * slot, and when the drop fails or goes nowhere, back to its Stop. `at` is its centre.
 */
export function ParkedChip({
  idea,
  flow,
  at,
}: {
  idea: Idea;
  flow: ChipFlow;
  at: Point;
}) {
  const chip = useRef<HTMLDivElement>(null);
  // It settles once, as it is let go.
  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const { duration, easing } = motionToken("hover");
    chip.current?.animate(
      [
        { rotate: "2deg", scale: "1.05" },
        { rotate: "0deg", scale: "1" },
      ],
      { duration, easing },
    );
  }, []);
  return (
    <div
      ref={chip}
      aria-hidden
      data-glide-ghost={`idea:${idea.id}`}
      style={{ left: at.x, top: at.y }}
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        CHIP,
        LIFTED,
        "-translate-x-1/2 -translate-y-1/2 pointer-events-none fixed z-50",
      )}
    >
      <ChipFace idea={idea} flow={flow} running={false} finished={false} />
    </div>
  );
}

/**
 * An Idea just added from the capture (ticket 432, Storyboard 20, step 3): its chip as it sits in
 * the Idea queue, uncoloured and not dragged, at rest (`shadow-resting`), that opens its sheet.
 */
export function AddedChip({ idea, onOpen }: { idea: Idea; onOpen: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={idea.title}
      onClick={onOpen}
      {...pressHandlers}
      className={cn(CHIP, "decor-press decor-lift min-w-0 flex-1 shadow-resting")}
    >
      <span aria-hidden className="decor-glow" />
      <ChipFace idea={idea} flow={null} running={false} finished={false} />
    </Button>
  );
}

function ChipFace({
  idea,
  flow,
  running,
  working = false,
  finished,
  attention = null,
  context = null,
  parentTitle,
  children,
}: {
  idea: Idea;
  flow: ChipFlow;
  running: boolean;
  working?: boolean;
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
        <TriangleAlert aria-hidden className="size-3.5 shrink-0 text-status-attention" />
      ) : null}
      {children}
      {attention ? <AttentionIcon attention={attention} /> : null}
      {running || finished ? (
        // Filled while a Session runs, rippling while it is Working; a ring once the Idea is
        // Done and its Session is kept (#84, tickets 242 and 354).
        <LiveDot finished={finished} attention={attention} working={working} />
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
          <CornerDownRight className="size-3.5 shrink-0" />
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
      <Gauge className="size-3.5 shrink-0" />
      {context}% · {words}
    </span>
  );
}

/** What the Idea's Session needs from the Owner, as an icon its description words (#5). */
function AttentionIcon({ attention }: { attention: SessionAttention }) {
  const Icon = ATTENTION_ICONS[attention];
  return <Icon aria-hidden className="size-3.5 shrink-0 text-status-attention" />;
}
