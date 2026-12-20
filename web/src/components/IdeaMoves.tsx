import { ArrowRight, Lock, Undo2 } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import type { Session } from "../../../src/shared/api.ts";
import { isLocked, waitingOnWords } from "../../../src/shared/waiting.ts";
import type { useFailureAt } from "../action";
import type { AppState, Idea } from "../api";
import { stillOpenWords } from "../children";
import { contextFill, contextValueText } from "../meters";
import { motionToken } from "../motion";
import { compactsFirst, flowStarts, type MoveOffer, moveIdeaTo } from "../move";
import { type RouteLayout, reasonLine, routesOnSheet } from "../place";
import { Callout } from "./Callout";
import { ContextFill } from "./ContextMeter";
import type { useConfirmFinish } from "./FinishConfirmation";
import { FlowStart } from "./FlowPicker";
import { HostButton } from "./HostWait";
import { RouteLabel } from "./RouteLabel";

/** Where the Idea goes next: what holds it, its Routes as Buttons and Move to (Storyboard 6). */
export function IdeaMoves({
  idea,
  flows,
  layout,
  confirmFinish,
  moving,
  continuedAt,
  lineAt,
  picked,
  onPick,
  defaultAbove,
  backTo,
  moveTo,
}: {
  /** How the Idea's Routes show, `routeLayout` of `moveOffers`; none while it is locked. */
  layout: RouteLayout<MoveOffer>;
  confirmFinish: ReturnType<typeof useConfirmFinish>;
  /** Move to, when it ends the Routes rather than sitting elsewhere on the sheet. */
  moveTo: ReactNode;
  /** A Done Idea's last Stage, which Move back returns it to, its sheet's one default. */
  backTo?: AppState["stages"][number];
  idea: Idea;
  flows: AppState["flows"];
  /**
   * Whether a row above the Routes holds the sheet's one default: the Session row's open action
   * while Claude Code works or Waits (ticket 354), Start Session (ticket 367), or Keep GitHub's
   * while a change GitHub overruled is in question (ticket 363). The Routes step back to
   * outline then.
   */
  defaultAbove: boolean;
  /** The sheet's Moves, so one runs at a time and each failure shows at its own control. */
  moving: ReturnType<typeof useFailureAt>;
  /** The running Session a Move onto that Stage would carry on, if any (ticket 167). */
  continuedAt: (stageId: string | null | undefined) => Session | undefined;
  /** Why a Move onto that Stage carries on or starts fresh, `moveLineAt`; none for Done. */
  lineAt: (stageId: string | null | undefined, compacts: boolean) => string | null;
  /** The key of the option picked at a fork, none before a pick: the sheet keeps it. */
  picked: string | undefined;
  onPick: (key: string) => void;
}) {
  // The Routes whose "Compact first" the Owner unticked; every other starts ticked (ticket 658).
  const [uncompacted, setUncompacted] = useState<ReadonlySet<string>>(new Set());
  const setCompact = (key: string, compact: boolean) =>
    setUncompacted((before) => {
      const next = new Set(before);
      if (compact) next.delete(key);
      else next.add(key);
      return next;
    });

  const locked = isLocked(idea);
  const childrenOpen = stillOpenWords(idea.children);
  // Where a Stage suggests a Route or has one, the first Route and one more show as Buttons, each
  // saying why in its quiet line; at a fork, up to five options show as choice cards over one
  // Button. The rest lead Move to (Storyboard 6, ticket 254), so the Routes, a set that grows,
  // never push the Idea out of the first screen (ADR 0072).
  const { shown } = routesOnSheet(layout);
  const primary = !childrenOpen && !defaultAbove;
  const notes: Notes = {
    moving,
    continuedAt,
    lineAt,
    compactOff: (key) => uncompacted.has(key),
    setCompact,
  };

  // From the Idea queue, the Flows to start on: picked from one list (ticket 253).
  const starts = locked ? [] : flowStarts(idea, flows);
  const back = moving.at("back");
  return (
    <FieldGroup>
      {backTo ? (
        // Undoing the Finish is the one thing a Done Idea's sheet is for (design language 3.3,
        // Finished; ticket 366); Move to stays under it for any other Stage.
        <Callout error={back.error}>
          <HostButton
            size="lg"
            // A Session that leads keeps the sheet's one default (ticket 257).
            variant={defaultAbove ? "outline" : "default"}
            className="w-full"
            busy={back.busy}
            disabled={moving.busy}
            onClick={() => back.attempt(moveIdeaTo(idea, backTo.id, confirmFinish))}
          >
            <Undo2 /> Move back to {backTo.name}
          </HostButton>
        </Callout>
      ) : null}
      {locked ? (
        <Alert>
          <Lock />
          <AlertTitle>Waits on {waitingOnWords(idea)}</AlertTitle>
          <AlertDescription>It can move once that closes on GitHub.</AlertDescription>
        </Alert>
      ) : null}
      {/* Marked for the sheet's glides: "still open" lands as a child is added, and the Routes
          and Move to under it slide down to make room (ticket 255). */}
      {childrenOpen ? (
        <FieldDescription data-glide="children-open">
          {childrenOpen}, so the next step can wait.
        </FieldDescription>
      ) : null}
      {shown.length > 0 || starts.length > 0 ? (
        <FieldSet className="gap-2" data-glide="routes">
          <FieldLegend className="sr-only">Routes</FieldLegend>
          {starts.length > 0 ? (
            <FlowStart idea={idea} flows={starts} moving={moving} primary={primary} />
          ) : null}
          {layout.kind === "fork" ? (
            <RouteFork
              options={shown}
              pickedKey={picked}
              onPick={onPick}
              primary={primary}
              notes={notes}
            />
          ) : (
            shown.map((offer, index) => (
              <RouteMove
                key={offer.key}
                offer={offer}
                // An optional Route (into Retro, issue 892) is never the default: nothing pushes it.
                primary={index === 0 && primary && layout.kind !== "optional"}
                why={reasonLine(offer)}
                {...notes}
              />
            ))
          )}
        </FieldSet>
      ) : null}
      {moveTo ? <div data-glide="move-to">{moveTo}</div> : null}
    </FieldGroup>
  );
}

/** What every Route's Move shares: the sheet's Moves and the lines under a Route's Button. */
interface Notes {
  moving: ReturnType<typeof useFailureAt>;
  continuedAt: (stageId: string | null | undefined) => Session | undefined;
  lineAt: (stageId: string | null | undefined, compacts: boolean) => string | null;
  /** Whether the Owner unticked that Route's Compact first (ticket 658). */
  compactOff: (key: string) => boolean;
  setCompact: (key: string, compact: boolean) => void;
}

/**
 * One Route's Button and its two quiet lines at most (ADR 0072): why to take it, then why the
 * Move carries on or starts fresh (ticket 896), carrying on a running Session with its context
 * fill and, past the Owner's attention line, Compact first (ticket 658). With no `offer`, a
 * fork's Button before a pick: "Pick a way", disabled. `fades` fades its words in anew as the
 * pick changes.
 */
function RouteMove({
  offer,
  primary,
  why,
  driverId,
  fades = false,
  moving,
  continuedAt,
  lineAt,
  compactOff,
  setCompact,
}: Notes & {
  offer: MoveOffer | undefined;
  primary: boolean;
  why: string | null;
  /** At a fork, the picked option's driver, which describes the Button. */
  driverId?: string;
  fades?: boolean;
}) {
  const ids = useId();
  const button = useRef<HTMLDivElement>(null);
  const route = moving.at(offer?.key ?? "fork");
  // Carrying on a running Session, its context fill decides Continue or Fresh.
  const continues = offer ? continuedAt(offer.toStageId) : undefined;
  // Past the Owner's attention line, the Move offers to compact first (ticket 658).
  const offersCompact = compactsFirst(continues);
  const compactFirst = offer !== undefined && offersCompact && !compactOff(offer.key);
  const line = offer ? lineAt(offer.toStageId, offersCompact) : null;
  const describedBy =
    cn(driverId, why && `${ids}-why`, line && `${ids}-line`) || undefined;
  // A new pick's words fade in where the last ones were (principle 27; shorter under reduced
  // motion, still a fade).
  const key = offer?.key;
  useEffect(() => {
    if (!fades || key === undefined) return;
    const { duration, easing } = motionToken("open");
    button.current
      ?.querySelector("button > span")
      ?.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing });
  }, [fades, key]);
  return (
    <>
      <div ref={button}>
        <Callout error={route.error}>
          <HostButton
            size="lg"
            variant={primary ? "default" : "outline"}
            className="w-full"
            busy={route.busy}
            disabled={moving.busy || !offer}
            aria-describedby={describedBy}
            onClick={() => offer && route.attempt(offer.take({ compactFirst }))}
          >
            {offer ? (
              <>
                <RouteLabel words={offer} />
                {offer.targetLabel ? null : <ArrowRight />}
              </>
            ) : (
              "Pick a way"
            )}
          </HostButton>
        </Callout>
      </div>
      {why || line ? (
        // Under a Route, why to take it, then what the Move does with the conversation (ADR 0072,
        // ticket 896): each one line on a phone. Named for the sheet's glides, so a new pick's
        // lines fade in where the last ones were.
        <div
          data-glide={`route-notes:${offer?.key}`}
          className="-mt-1 mb-1 grid gap-1 text-muted-foreground text-xs"
        >
          {why ? <p id={`${ids}-why`}>{why}</p> : null}
          {line ? (
            <p className="flex flex-wrap items-center gap-x-2">
              <span id={`${ids}-line`}>
                {continues ? (
                  // One string for a screen reader, the fill's words after the line's.
                  <>
                    <span aria-hidden>{line}</span>
                    <span className="sr-only">
                      {`${line}, ${contextValueText(contextFill(continues.context))}`}
                    </span>
                  </>
                ) : (
                  line
                )}
              </span>
              {continues ? <ContextFill reading={continues.context} /> : null}
              {offer && continues && offersCompact ? (
                <label
                  htmlFor={`${ids}-compact`}
                  className="flex items-center gap-1.5 pointer-coarse:min-h-11"
                >
                  <Checkbox
                    id={`${ids}-compact`}
                    checked={compactFirst}
                    disabled={moving.busy}
                    onCheckedChange={(checked) => setCompact(offer.key, checked === true)}
                  />
                  Compact first
                </label>
              ) : null}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/**
 * A fork (ADR 0072, ticket 896): where Matt Pocock's process branches on a question only the
 * Owner can answer, the options as choice cards, each the Route's words with the driver that decides it,
 * none picked; under them one Button, "Pick a way" until a pick, then the picked Route's words,
 * with its lines under it. A picked Route that goes clears the pick.
 */
function RouteFork({
  options,
  pickedKey,
  onPick,
  primary,
  notes,
}: {
  options: MoveOffer[];
  pickedKey: string | undefined;
  onPick: (key: string) => void;
  primary: boolean;
  notes: Notes;
}) {
  const id = useId();
  const picked = options.find((each) => each.key === pickedKey);
  return (
    <>
      <FieldSet className="gap-2">
        <FieldLegend id={`${id}-legend`} variant="label" className="mb-0">
          Pick the next step
        </FieldLegend>
        <RadioGroup
          aria-labelledby={`${id}-legend`}
          value={picked?.key ?? ""}
          onValueChange={onPick}
          disabled={notes.moving.busy}
          className="gap-1"
        >
          {options.map((option) => (
            <FieldLabel
              key={option.key}
              htmlFor={`${id}-${option.key}`}
              // Compact cards, the driver a quiet text-xs line as a Route's reason is, so four
              // and the Button fit an iPhone's first screen under the Session row.
              // The pick's border and ground change smoothly, as a selected state's do; nothing
              // under reduced motion.
              className="has-data-[state=checked]:border-foreground has-data-[state=checked]:bg-accent motion-safe:transition-[border-color,background-color] motion-safe:duration-(--motion-open-duration) motion-safe:ease-(--motion-open-easing) dark:has-data-[state=checked]:bg-accent [&>*]:data-[slot=field]:px-3 [&>*]:data-[slot=field]:py-1.5"
            >
              <Field orientation="horizontal" className="items-start gap-3">
                <RadioGroupItem
                  value={option.key}
                  id={`${id}-${option.key}`}
                  aria-labelledby={`${id}-${option.key}-title`}
                  aria-describedby={
                    option.reason ? `${id}-${option.key}-driver` : undefined
                  }
                  className="mt-0.5"
                />
                <FieldContent className="gap-0.5">
                  <FieldTitle id={`${id}-${option.key}-title`}>
                    <RouteLabel words={option} />
                  </FieldTitle>
                  {option.reason ? (
                    <FieldDescription
                      id={`${id}-${option.key}-driver`}
                      className="text-xs"
                    >
                      {option.reason}
                    </FieldDescription>
                  ) : null}
                </FieldContent>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
      </FieldSet>
      <RouteMove
        offer={picked}
        primary={primary}
        why={null}
        driverId={picked?.reason ? `${id}-${picked.key}-driver` : undefined}
        fades
        {...notes}
      />
    </>
  );
}
