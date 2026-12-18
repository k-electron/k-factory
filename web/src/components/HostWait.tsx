import { ServerOff } from "lucide-react";
import {
  Children,
  type ComponentProps,
  isValidElement,
  type ReactNode,
  useContext,
  useId,
} from "react";
import { AlertDialogAction } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ComboboxTrigger } from "@/components/ui/combobox";
import { SelectTrigger } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { useSpinnerDue } from "../hooks";
import { HostContext } from "./hostContext";
import { usePresence } from "./presence";

/** What an action that needs the Host says while it can't be reached (design language 3.3). */
export const WAITS_FOR_HOST = "Waits for the Host";

/**
 * Whether actions that need the Host wait for it, and how a control says so to a screen reader
 * (ticket 215). `waits` follows the Host notice, grace included, so a blip as a phone wakes
 * turns nothing off. Give `lineId` to the control's face and `describedBy` to the control.
 */
export function useHostWait(): {
  waits: boolean;
  lineId: string;
  describedBy: string | undefined;
} {
  const waits = useContext(HostContext).lost;
  const lineId = useId();
  return { waits, lineId, describedBy: waits ? lineId : undefined };
}

/**
 * The least a control that says it waits in its own box is wide, from the start, so the words
 * fit beside its own and nothing moves as they come (design language 1.6, rule 3).
 */
const WAITING_WORDS_ROOM = "relative min-w-36";

/** The least a text button is wide, so a Spinner fits before its centred words (3.4). */
const BUSY_ROOM = "min-w-24";

/** Both faces of a control fade at `open` as they arrive and at `close` as they go (1.6). */
const arriving = "duration-(--motion-open-duration) ease-(--motion-open-easing)";
const leaving = "duration-(--motion-close-duration) ease-(--motion-close-easing)";

/**
 * The Spinner a busy control shows beside its words once its action has taken a second (design
 * language 3.4, ticket 480). It stands outside the words' flow, so nothing moves as it comes; it
 * is hidden from a screen reader, as the control's aria-busy says it is on its way.
 */
function BusyMark({ className }: { className?: string }) {
  return (
    <Spinner
      role="presentation"
      aria-label={undefined}
      aria-hidden
      className={className}
    />
  );
}

/**
 * A busy control's words (design language 3.4, ticket 840): once its action has taken a second,
 * the Spinner takes the place of a leading icon, stacked over it as the icon fades, or with none
 * stands just before the words, outside their flow. Either way nothing moves.
 */
function BusyWords({
  spinning,
  className,
  children,
}: {
  spinning: boolean;
  className?: string;
  children: ReactNode;
}) {
  const leading = isValidElement(Children.toArray(children)[0]);
  return (
    <span
      className={cn(
        "relative inline-flex min-w-0 items-center gap-2 [&>svg:first-child]:transition-opacity",
        spinning && leading && "[&>svg:first-child]:opacity-0",
        className,
      )}
    >
      {children}
      {spinning ? (
        <BusyMark className={leading ? "absolute left-0" : "absolute right-full mr-2"} />
      ) : null}
    </span>
  );
}

/**
 * The words "Waits for the Host", there only while they're needed: they fade in at `open` and
 * fade out at `close` before they go, so a control's text is its own once the Host is back.
 */
function WaitLine({
  waits,
  id,
  className,
}: {
  waits: boolean;
  id?: string;
  className: string;
}) {
  const { shown, leaving: going } = usePresence(waits ? WAITS_FOR_HOST : null);
  if (shown === null) return null;
  return (
    <span
      id={id}
      aria-hidden
      data-state={going ? "closed" : "open"}
      className={cn(
        "pointer-events-none data-[state=closed]:animate-[motion-fade-out_var(--motion-close-duration)_var(--motion-close-easing)_forwards] data-[state=open]:animate-[motion-fade-in_var(--motion-open-duration)_var(--motion-open-easing)]",
        className,
      )}
    >
      {shown}
    </span>
  );
}

/**
 * A control's words while its action waits for the Host (ticket 215): its own words rise a
 * little and "Waits for the Host" fades in under them, inside its box, so nothing around it
 * moves and it still says what it does. Only transform and opacity move (1.6, rule 1); under
 * reduced motion the rise is a change in place, at the `hover` timing (rule 8). The control
 * needs the target height (1.4) for both lines.
 */
export function WaitingWords({
  waits,
  lineId,
  start = false,
  spinning = false,
  children,
}: {
  waits: boolean;
  /** The line's id, which the control's description points at; hidden from its name. */
  lineId: string;
  /** The line starts where the words do, as a picker's value does, rather than centred. */
  start?: boolean;
  /** Its action has taken a second: a Spinner shows, as `BusyWords` places it (3.4). */
  spinning?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <BusyWords
        spinning={spinning}
        className={cn(
          "transition-transform motion-reduce:duration-(--motion-hover-duration)",
          waits ? cn("-translate-y-2", arriving) : leaving,
        )}
      >
        {children}
      </BusyWords>
      <WaitLine
        waits={waits}
        id={lineId}
        className={cn(
          "absolute top-[calc(50%+2px)] truncate font-normal text-xs leading-4",
          start ? "inset-x-3 text-left" : "inset-x-2 text-center",
        )}
      />
    </>
  );
}

/**
 * An icon control's face while its action waits for the Host (ticket 215): its icon fades into
 * the Host notice's, in the same place. The words are its description, and where it sits beside
 * a field, that field's placeholder.
 */
export function WaitingIcon({
  waits,
  lineId,
  spinning = false,
  children,
}: {
  waits: boolean;
  /** The id for its words, or none where a line beside it says them. */
  lineId?: string;
  /** Its action has taken a second: a Spinner stands in its icon's place (3.4). */
  spinning?: boolean;
  children: ReactNode;
}) {
  return (
    <span className="grid place-items-center *:[grid-area:1/1]">
      {lineId ? <WaitLine waits={waits} id={lineId} className="sr-only" /> : null}
      <span
        className={cn(
          "inline-flex transition-opacity",
          waits || spinning ? cn("opacity-0", leaving) : cn("opacity-100", arriving),
        )}
      >
        {children}
      </span>
      {spinning ? <BusyMark /> : null}
      <ServerOff
        aria-hidden
        className={cn(
          "transition-opacity",
          waits ? cn("opacity-100", arriving) : cn("opacity-0", leaving),
        )}
      />
    </span>
  );
}

/**
 * A Button whose action needs the Host (ticket 215, design language 3.3): while the Host can't be
 * reached it is off and says so in its own box, and it comes back once the Host answers. While
 * its action is on its way (`busy`) it is off at once and says so to a screen reader, and after a
 * second a Spinner shows in its leading icon's place, or beside its words, which stay (3.4,
 * tickets 480 and 840).
 */
export function HostButton({
  disabled,
  busy = false,
  children,
  className,
  size,
  lineBeside,
  ...props
}: ComponentProps<typeof Button> & {
  /** Its action is on its way to the Host. */
  busy?: boolean;
  /**
   * The id of a line beside it that says it waits, such as a WaitingBeside or a field's note, in
   * place of its own: an icon button's, or one too narrow for the words.
   */
  lineBeside?: string;
}) {
  const own = useHostWait();
  const waits = own.waits;
  const spinning = useSpinnerDue(busy);
  const describedBy = waits ? (lineBeside ?? own.lineId) : undefined;
  const face = size?.startsWith("icon") ? (
    <WaitingIcon
      waits={waits}
      lineId={lineBeside ? undefined : own.lineId}
      spinning={spinning}
    >
      {children}
    </WaitingIcon>
  ) : lineBeside ? (
    <BusyWords spinning={spinning}>{children}</BusyWords>
  ) : (
    <WaitingWords waits={waits} lineId={own.lineId} spinning={spinning}>
      {children}
    </WaitingWords>
  );
  // A button that says it in its own box keeps room for the words from the start (1.6, rule 3);
  // one whose line is beside it keeps room for the Spinner before its words (3.4).
  const room = !size?.startsWith("icon") && (lineBeside ? BUSY_ROOM : WAITING_WORDS_ROOM);
  return (
    <Button
      {...props}
      size={size}
      disabled={disabled || busy || waits}
      aria-busy={busy || undefined}
      aria-describedby={cn(props["aria-describedby"], describedBy) || undefined}
      className={cn("relative", room, className)}
    >
      {face}
    </Button>
  );
}

/**
 * A field whose Add waits for the Host (ticket 215): "Waits for the Host" shows at its end,
 * beside the Add button, over the field's own space, so nothing moves and what was typed stays
 * and can still be typed. Give it the Input as its child.
 */
export function WaitingBeside({
  waits,
  lineId,
  children,
}: {
  waits: boolean;
  /** The line's id, for the Add button's description. */
  lineId: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("relative min-w-0 flex-1", waits && "[&_input]:pr-36")}>
      {children}
      <WaitLine
        waits={waits}
        id={lineId}
        className="absolute inset-y-0 right-3 flex items-center text-muted-foreground text-xs"
      />
    </div>
  );
}

/**
 * A picker's trigger whose choice is a request to the Host, such as a Launch option in a row of
 * three (ticket 215): off while the Host can't be reached. It is too narrow for the words, so its
 * chevron fades into the Host notice's icon instead, as an icon button's does, and the words are
 * its description.
 */
export function HostSelectTrigger({
  disabled,
  className,
  children,
  ...props
}: ComponentProps<typeof SelectTrigger>) {
  const { waits, lineId, describedBy } = useHostWait();
  return (
    <SelectTrigger
      {...props}
      disabled={disabled || waits}
      aria-describedby={cn(props["aria-describedby"], describedBy) || undefined}
      className={cn(
        "relative [&>svg:last-child]:transition-opacity",
        waits
          ? cn("[&>svg:last-child]:opacity-0", arriving)
          : cn("[&>svg:last-child]:opacity-50", leaving),
        className,
      )}
    >
      {children}
      <WaitLine waits={waits} id={lineId} className="sr-only" />
      <ServerOff
        aria-hidden
        className={cn(
          "absolute right-3 transition-opacity",
          waits ? cn("opacity-100", arriving) : cn("opacity-0", leaving),
        )}
      />
    </SelectTrigger>
  );
}

/**
 * A field that saves on its own, or a choice, whose save waits for the Host (ticket 215):
 * "Waits for the Host" shows at the end of its label's row, over space the row already has, so
 * nothing moves. Put it beside the label in a `relative` box as wide as the row, such as the
 * Field or the legend; give `lineId` to the controls' descriptions while it waits.
 */
export function WaitingAtLabel({ waits, lineId }: { waits: boolean; lineId: string }) {
  return (
    <WaitLine
      waits={waits}
      id={lineId}
      className="absolute top-0 right-0 w-auto! font-normal text-muted-foreground text-xs leading-4"
    />
  );
}

/**
 * A confirmation's answer that is a request to the Host, such as Delete or Finish (ticket 215):
 * off while the Host can't be reached, saying so in its own box. While it is on its way (`busy`)
 * it is off at once, and after a second a Spinner shows beside its words (3.4, ticket 480).
 */
export function HostDialogAction({
  disabled,
  busy = false,
  className,
  children,
  ...props
}: ComponentProps<typeof AlertDialogAction> & {
  /** Its request is on its way to the Host. */
  busy?: boolean;
}) {
  const { waits, lineId, describedBy } = useHostWait();
  const spinning = useSpinnerDue(busy);
  return (
    <AlertDialogAction
      {...props}
      disabled={disabled || busy || waits}
      aria-busy={busy || undefined}
      aria-describedby={cn(props["aria-describedby"], describedBy) || undefined}
      className={cn(WAITING_WORDS_ROOM, className)}
    >
      <WaitingWords waits={waits} lineId={lineId} spinning={spinning}>
        {children}
      </WaitingWords>
    </AlertDialogAction>
  );
}

/**
 * A Combobox's trigger whose pick needs the Host (ticket 254): off while it can't be reached,
 * saying "Waits for the Host" under its value in its own box. While its pick is on its way
 * (`busy`) it is off at once, and after a second its chevron fades into a Spinner (3.4, ticket
 * 840).
 */
export function HostComboboxTrigger({
  disabled,
  busy = false,
  className,
  children,
  ...props
}: ComponentProps<typeof ComboboxTrigger> & {
  /** Its pick is on its way to the Host. */
  busy?: boolean;
}) {
  const { waits, lineId, describedBy } = useHostWait();
  const spinning = useSpinnerDue(busy);
  return (
    <ComboboxTrigger
      {...props}
      disabled={disabled || busy || waits}
      aria-busy={busy || undefined}
      aria-describedby={cn(props["aria-describedby"], describedBy) || undefined}
      className={cn(
        "relative [&>svg:last-child]:transition-opacity",
        spinning && "[&>svg:last-child]:opacity-0!",
        className,
      )}
    >
      <WaitingWords waits={waits} lineId={lineId} start>
        {children}
      </WaitingWords>
      {spinning ? <BusyMark className="absolute right-3" /> : null}
    </ComboboxTrigger>
  );
}
