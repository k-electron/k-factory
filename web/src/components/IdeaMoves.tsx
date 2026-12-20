import { ArrowRight, Lock, Undo2 } from "lucide-react";
import { Fragment, type ReactNode, useId, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import {
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import type { Session } from "../../../src/shared/api.ts";
import { isLocked, waitingOnWords } from "../../../src/shared/waiting.ts";
import type { useFailureAt } from "../action";
import type { AppState, Idea } from "../api";
import { stillOpenWords } from "../children";
import { contextFill, contextValueText } from "../meters";
import { compactsFirst, flowStarts, moveIdeaTo, type moveOffers } from "../move";
import { routeLayout } from "../place";
import { Callout } from "./Callout";
import { ContextFill } from "./ContextMeter";
import type { useConfirmFinish } from "./FinishConfirmation";
import { FlowStart } from "./FlowPicker";
import { HostButton } from "./HostWait";
import { RouteLabel } from "./RouteLabel";

/** The Routes shown as Buttons; the rest sit in Move to's list, as do every Stage (ticket 254). */
export const ROUTE_BUTTONS = 2;

/** Where the Idea goes next: what holds it, its Routes as Buttons and Move to (Storyboard 6). */
export function IdeaMoves({
  idea,
  flows,
  offers,
  confirmFinish,
  moving,
  continuedAt,
  defaultAbove,
  backTo,
  moveTo,
}: {
  /** The Idea's Routes, as `moveOffers` gives them; none while it is locked. */
  offers: ReturnType<typeof moveOffers>;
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
}) {
  const noteIds = useId();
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
  // The first Route and one more show as Buttons; the rest lead Move to (Storyboard 6, ticket
  // 254), so the Routes, a set that grows, never push the Idea out of the first screen. The
  // suggested Route comes first (`moveOffers`), and where a Stage suggests one or has one, each
  // Button says why in its quiet line; a fork shows as before (ADR 0072).
  const buttons = offers.slice(0, ROUTE_BUTTONS);
  const { kind } = routeLayout(offers);

  // From the Idea queue, the Flows to start on: picked from one list (ticket 253).
  const starts = locked ? [] : flowStarts(idea, flows);
  const childrenOpen = stillOpenWords(idea.children);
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
      {buttons.length > 0 || starts.length > 0 ? (
        <FieldSet className="gap-2" data-glide="routes">
          <FieldLegend className="sr-only">Routes</FieldLegend>
          {starts.length > 0 ? (
            <FlowStart
              idea={idea}
              flows={starts}
              moving={moving}
              primary={!childrenOpen && !defaultAbove}
            />
          ) : null}
          {buttons.map((offer, index) => {
            const route = moving.at(offer.key);
            // Carrying on a running Session, its context fill decides Continue or Fresh.
            const continues = continuedAt(offer.toStageId);
            const noteId = `${noteIds}-${offer.key}`;
            // Past the Owner's attention line, the Move offers to compact first (ticket 658).
            const offersCompact = compactsFirst(continues);
            const compactFirst = offersCompact && !uncompacted.has(offer.key);
            const why = kind === "fork" ? null : reasonLine(offer);
            const reasonId = `${noteId}-reason`;
            const describedBy =
              [why ? reasonId : null, continues ? noteId : null]
                .filter(Boolean)
                .join(" ") || undefined;
            return (
              <Fragment key={offer.key}>
                <Callout error={route.error}>
                  <HostButton
                    size="lg"
                    variant={
                      index === 0 && !childrenOpen && !defaultAbove
                        ? "default"
                        : "outline"
                    }
                    className="w-full"
                    busy={route.busy}
                    disabled={moving.busy}
                    aria-describedby={describedBy}
                    onClick={() => route.attempt(offer.take({ compactFirst }))}
                  >
                    <RouteLabel words={offer} />
                    {offer.targetLabel ? null : <ArrowRight />}
                  </HostButton>
                </Callout>
                {why || continues ? (
                  // At most two quiet lines under a Route: why to take it, then what the Move
                  // carries on (ADR 0072).
                  <div className="-mt-1 mb-1 grid gap-1 text-muted-foreground text-xs">
                    {why ? <p id={reasonId}>{why}</p> : null}
                    {continues ? (
                      <p className="flex flex-wrap items-center gap-x-2">
                        <span aria-hidden>Continues the running Session</span>
                        <span id={noteId} className="sr-only">
                          Continues the running Session,{" "}
                          {contextValueText(contextFill(continues.context))}
                        </span>
                        <ContextFill reading={continues.context} />
                        {offersCompact ? (
                          <label
                            htmlFor={`${noteId}-compact`}
                            className="flex items-center gap-1.5 pointer-coarse:min-h-11"
                          >
                            <Checkbox
                              id={`${noteId}-compact`}
                              checked={compactFirst}
                              disabled={moving.busy}
                              onCheckedChange={(checked) =>
                                setCompact(offer.key, checked === true)
                              }
                            />
                            Compact first
                          </label>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </Fragment>
            );
          })}
        </FieldSet>
      ) : null}
      {moveTo ? <div data-glide="move-to">{moveTo}</div> : null}
    </FieldGroup>
  );
}

/**
 * A Route Button's line on why to take it (ADR 0072): "Suggested: " and its reason on the
 * suggested one, or "Suggested" where it has none; its reason on any other; none without one.
 */
function reasonLine({ reason, suggested }: { reason?: string; suggested?: boolean }) {
  if (suggested) return reason ? `Suggested: ${reason}` : "Suggested";
  return reason || null;
}
