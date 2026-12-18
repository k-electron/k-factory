import { Lock } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { ItemContent, ItemDescription, ItemGroup, ItemMedia } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { buildStage } from "../../../src/shared/pipeline.ts";
import { waitingOnWords } from "../../../src/shared/waiting.ts";
import type { AppState, Idea } from "../api";
import { useDeviceValue } from "../deviceStorage";
import { drawnBelow, reducedMotion } from "../motion";
import { placeLabel } from "../place";
import { type ProgressFold, progressFolds } from "../progressFolds";
import { doneOf, ticketCount } from "../tickets";
import { AddDecision } from "./AddDecision";
import { Figure } from "./Figure";
import { FlowDot } from "./FlowDot";
import { FoldTrigger } from "./FoldTrigger";
import { ListRow, ListRowTitle } from "./ListRow";
import { TicketRows } from "./TicketList";

/**
 * An Idea's progress, under its Moves (ticket 455, Storyboards 5 and 8): its Tickets and its
 * Child Ideas, each one fold the Device remembers for every Idea sheet (design language 2.3,
 * 3.9), its count on the fold's row. Flat on the sheet, grouped by space (principle 25). Add
 * decision sits under the Children (§3.8: a create action sits under its list; ticket 255); the
 * child it adds fades in at the list's end, the Children opened onto it, by the sheet's glides
 * (§1.6 rule 4), which is why its parts are marked.
 */
export function TicketsAndChildren({
  idea,
  childIdeas,
  flows,
  stages,
  onOpenIdea,
  canAddDecision,
  canBuildTickets,
}: {
  idea: Idea;
  /** The Idea's Child Ideas on the board, in its order. */
  childIdeas: Idea[];
  flows: AppState["flows"];
  stages: AppState["stages"];
  /** Opens a Child Idea's sheet. */
  onOpenIdea: (ideaId: string) => void;
  /** Whether a decision can go under the Idea: it has an Issue and isn't Done. */
  canAddDecision: boolean;
  /** Whether a Ticket can be built on its own: the Idea isn't Done and its folder is there. */
  canBuildTickets: boolean;
}) {
  const count = ticketCount(idea.tickets);
  const hasChildren = idea.children.total > 0 || childIdeas.length > 0;
  // The child just added, until its row is in the sheet's first screen (Storyboard 8, step 3).
  const [landing, setLanding] = useState<string | null>(null);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!landing || !childIdeas.some((child) => child.id === landing)) return;
    const row = section.current?.querySelector(
      `[data-glide="child:${CSS.escape(landing)}"]`,
    );
    if (!row) return;
    setLanding(null);
    revealWhereItLands(row);
  }, [landing, childIdeas]);
  return (
    <section ref={section} aria-label="Progress" className="grid gap-1">
      {count ? (
        <Fold fold="tickets" name="Tickets" count={count} glide="tickets">
          <TicketRows
            tickets={idea.tickets}
            ideaId={idea.id}
            canBuild={
              canBuildTickets && buildStage(stages, flows, idea.flowId) !== undefined
            }
          />
        </Fold>
      ) : null}
      {hasChildren ? (
        // The count is GitHub's, every child under the Issue; the rows are those on the board,
        // since a child closed before the board read it never became an Idea (ticket 91).
        <Fold
          fold="children"
          name="Children"
          count={doneOf(idea.children.done, idea.children.total)}
          glide="children"
        >
          <ItemGroup aria-label="Children">
            {childIdeas.map((child) => (
              <ChildRow
                key={child.id}
                glide={`child:${child.id}`}
                child={child}
                flows={flows}
                stages={stages}
                onOpen={() => onOpenIdea(child.id)}
              />
            ))}
          </ItemGroup>
        </Fold>
      ) : null}
      {canAddDecision ? (
        <div data-glide="add-decision">
          <AddDecision
            idea={idea}
            flows={flows}
            // The Children open onto the child just added (Storyboard 8, step 3).
            onAdded={(childId) => {
              progressFolds.set(
                progressFolds.get().filter((fold) => fold !== "children"),
              );
              setLanding(childId);
            }}
          />
        </div>
      ) : null}
    </section>
  );
}

/**
 * Scrolls `element`'s scroller just far enough that it shows wholly, with a line of room under
 * it, where it lands: the sections around it are part way through their glides, so its box now
 * is higher than where it settles and `scrollIntoView` would find it already in view.
 */
function revealWhereItLands(element: Element) {
  let scroller = element.parentElement;
  while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY))
    scroller = scroller.parentElement;
  if (!scroller) return;
  let bottom = element.getBoundingClientRect().bottom;
  for (let at: Element | null = element; at && at !== scroller; at = at.parentElement)
    bottom -= drawnBelow(at);
  const short = bottom + 16 - scroller.getBoundingClientRect().bottom;
  if (short > 0)
    scroller.scrollBy({ top: short, behavior: reducedMotion() ? "auto" : "smooth" });
}

/** One of Progress's folds: a row with its name and count, folding open onto its list. */
function Fold({
  fold,
  name,
  count,
  glide,
  children,
}: {
  fold: ProgressFold;
  name: string;
  count: { value: string; rest: string };
  /** Its name for the sheet's glides. */
  glide: string;
  children: ReactNode;
}) {
  const open = useDeviceValue(progressFolds, (folded) => !folded.includes(fold));
  return (
    <Collapsible
      data-glide={glide}
      open={open}
      onOpenChange={(next) => {
        const others = progressFolds.get().filter((each) => each !== fold);
        progressFolds.set(next ? others : [...others, fold]);
      }}
    >
      <FoldTrigger>
        <span className="font-medium">{name}</span>
        <Figure value={count.value} rest={count.rest} className="ml-auto text-xs" />
      </FoldTrigger>
      <CollapsibleContent className="pb-1 pl-6">{children}</CollapsibleContent>
    </Collapsible>
  );
}

/**
 * A Child Idea: its Flow's dot, its title, where it is and what it waits on. The whole row is the
 * target, a 44 px row on a coarse pointer, and opens its sheet (going into one of many, §2.4).
 */
function ChildRow({
  child,
  glide,
  flows,
  stages,
  onOpen,
}: {
  child: Idea;
  /** Its name for the sheet's glides, so it fades in as it lands (§1.6 rule 4). */
  glide: string;
  flows: AppState["flows"];
  stages: AppState["stages"];
  onOpen: () => void;
}) {
  const waiting = child.doneAt === null && child.waitingOn.length > 0;
  return (
    <ListRow className="p-0" data-glide={glide}>
      <button
        type="button"
        onClick={onOpen}
        className="-mx-2 flex min-h-9 w-[calc(100%+1rem)] min-w-0 items-start gap-2 rounded-md px-2 py-1 text-left hover:bg-accent pointer-coarse:min-h-11"
      >
        <ItemMedia className="translate-y-1.5 self-start">
          <FlowDot
            color={flows.find((flow) => flow.id === child.flowId)?.color ?? null}
          />
        </ItemMedia>
        <ItemContent className="min-w-0 gap-0.5 wrap-anywhere">
          <ListRowTitle
            className={cn(child.doneAt !== null && "text-muted-foreground line-through")}
          >
            {child.title}
          </ListRowTitle>
          <ItemDescription className="line-clamp-none text-xs">
            {placeLabel(stages, child.stageId, child.doneAt !== null)}
            {waiting ? (
              <>
                {" · "}
                <Lock aria-hidden className="inline size-3 align-[-1px]" /> Waits on{" "}
                {waitingOnWords(child)}
              </>
            ) : null}
          </ItemDescription>
        </ItemContent>
      </button>
    </ListRow>
  );
}
