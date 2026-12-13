import { ChevronRight, Lock } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ItemContent, ItemDescription, ItemGroup, ItemMedia } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { waitingOnWords } from "../../../src/shared/waiting.ts";
import type { AppState, Idea } from "../api";
import { useDeviceValue } from "../deviceStorage";
import { placeLabel } from "../place";
import { type ProgressFold, progressFolds } from "../progressFolds";
import { ticketCount } from "../tickets";
import { FlowDot } from "./FlowDot";
import { ListRow, ListRowTitle } from "./ListRow";
import { TicketRows } from "./TicketList";

/**
 * An Idea's progress, under its Moves (ticket 455, Storyboards 5 and 8): its Tickets and its
 * Child Ideas, each one fold the Device remembers for every Idea sheet (design language 2.3,
 * 3.9), its count on the fold's row. Flat on the sheet, grouped by space (principle 25).
 */
export function Progress({
  idea,
  childIdeas,
  flows,
  stages,
  onOpenIdea,
  className,
  style,
}: {
  idea: Idea;
  /** The Idea's Child Ideas on the board, in its order. */
  childIdeas: Idea[];
  flows: AppState["flows"];
  stages: AppState["stages"];
  /** Opens a Child Idea's sheet. */
  onOpenIdea: (ideaId: string) => void;
  className?: string;
  style?: CSSProperties;
}) {
  const count = ticketCount(idea.tickets);
  return (
    <section aria-label="Progress" className={cn("grid gap-1", className)} style={style}>
      {count ? (
        <Fold fold="tickets" name="Tickets" count={count.short}>
          <TicketRows tickets={idea.tickets} />
        </Fold>
      ) : null}
      {idea.children.total > 0 || childIdeas.length > 0 ? (
        // The count is GitHub's, every child under the Issue; the rows are those on the board,
        // since a child closed before the board read it never became an Idea (ticket 91).
        <Fold
          fold="children"
          name="Children"
          count={`${idea.children.done} of ${idea.children.total} done`}
        >
          <ItemGroup aria-label="Children">
            {childIdeas.map((child) => (
              <ChildRow
                key={child.id}
                child={child}
                flows={flows}
                stages={stages}
                onOpen={() => onOpenIdea(child.id)}
              />
            ))}
          </ItemGroup>
        </Fold>
      ) : null}
    </section>
  );
}

/** One of Progress's folds: a row with its name and count, folding open onto its list. */
function Fold({
  fold,
  name,
  count,
  children,
}: {
  fold: ProgressFold;
  name: string;
  count: string;
  children: ReactNode;
}) {
  const open = useDeviceValue(progressFolds, (folded) => !folded.includes(fold));
  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => {
        const others = progressFolds.get().filter((each) => each !== fold);
        progressFolds.set(next ? others : [...others, fold]);
      }}
    >
      <CollapsibleTrigger className="flex min-h-9 w-full items-center gap-2 rounded-md text-left text-sm pointer-coarse:min-h-11 [&[data-state=open]>svg]:rotate-90">
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground transition-transform"
          aria-hidden
        />
        <span className="font-medium">{name}</span>
        <span className="ml-auto text-muted-foreground text-xs">{count}</span>
      </CollapsibleTrigger>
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
  flows,
  stages,
  onOpen,
}: {
  child: Idea;
  flows: AppState["flows"];
  stages: AppState["stages"];
  onOpen: () => void;
}) {
  const waiting = child.doneAt === null && child.waitingOn.length > 0;
  return (
    <ListRow className="p-0">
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
