import { RotateCcw, TriangleAlert } from "lucide-react";
import { type CSSProperties, Fragment, useId } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { cn } from "@/lib/utils";
import type { AppState } from "../api";
import {
  answerWords,
  type NeedsYou,
  type NeedsYouRow,
  needsYouCounts,
  useAnswer,
} from "../attention";
import { endingWords, GAVE_UP_WORDS, useCarryOn } from "../ending";
import { notAppliedCountWords } from "../githubStatus";
import { STATUS, STATUS_ICONS, statusOf } from "../status";
import { Callout } from "./Callout";
import { FlowDot } from "./FlowDot";
import { HostButton } from "./HostWait";
import { ListRow, RowFix } from "./ListRow";
import { StatusMark } from "./StatusBadge";

/**
 * What needs the Owner somewhere, rolled up from its Sessions (ticket 452, principle 17): each
 * count with its icon and its words, "1 Waiting · 1 Bell", in the Attention colour, never the
 * colour or the number alone (design language 1.1, 3.2). On Home's card, also the changes a
 * sync didn't apply, "A change wasn't applied", which wait on the Owner too (ticket 364). Nothing
 * when nothing needs the Owner. A mark: it takes no motion (3.12, principle 18).
 */
export function NeedsYouWords({
  needs,
  notApplied = 0,
  className,
}: {
  needs: NeedsYou | undefined;
  /** How many changes a sync didn't apply. */
  notApplied?: number;
  className?: string;
}) {
  const counts = [
    ...(needs ? needsYouCounts(needs) : []).map(({ kind, words }) => ({
      kind,
      words,
      Icon: STATUS_ICONS[STATUS[kind].mark],
    })),
    ...(notApplied > 0
      ? [
          {
            kind: "notApplied",
            words: notAppliedCountWords(notApplied),
            Icon: TriangleAlert,
          },
        ]
      : []),
  ];
  if (counts.length === 0) return null;
  return (
    <span
      data-slot="needs-you"
      className={cn(
        "inline-flex items-center gap-1.5 font-medium text-status-attention",
        className,
      )}
    >
      {counts.map(({ kind, words, Icon }, index) => {
        return (
          <Fragment key={kind}>
            {index > 0 ? <span aria-hidden>·</span> : null}
            <span className="inline-flex items-center gap-1">
              <Icon aria-hidden className="size-3.5 shrink-0" />
              <span>{words}</span>
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}

/**
 * Home's Needs you list (ticket 471, Storyboards 1 and 3): one row per Session that needs the
 * Owner across every Workspace, most urgent first. Each row is the Idea's chip face (its Flow's
 * dot, title and attention icon) over its Stage and Workspace, and its action's word at its end,
 * whose hit area is the whole row (2.4, going into one of many things that grow with data). A
 * row's Button is filled when its row has a problem to fix, the first such Home's one default
 * (3.4, ticket 853), and outline when it only goes elsewhere. With no rows, one
 * calm line says nothing needs the Owner (principles 12, 24). Resting with the cards, never above
 * them (1.5); its icons are marks and take no motion of their own (3.12).
 */
export function NeedsYouList({
  state,
  rows,
  nothingElseNeedsYou = true,
  className,
  style,
}: {
  state: AppState;
  rows: readonly NeedsYouRow[];
  /**
   * Whether nothing outside the rows needs the Owner either, such as a change a sync didn't
   * apply, so that no rows can say "Nothing needs you." (ticket 364).
   */
  nothingElseNeedsYou?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const heading = useId();
  // The first row's Button is Home's one default Button (3.4, ticket 874).
  const first = rows[0];
  if (rows.length === 0 && !nothingElseNeedsYou) return null;
  if (rows.length === 0)
    return (
      <p className={cn("px-1 text-muted-foreground text-sm", className)} style={style}>
        Nothing needs you.
      </p>
    );
  return (
    <section
      aria-labelledby={heading}
      className={cn("grid gap-1.5", className)}
      style={style}
    >
      <h2 id={heading} className="px-1 text-heading">
        Needs you
      </h2>
      <Card size="rows" className="gap-0">
        <ItemGroup aria-labelledby={heading}>
          {rows.map((row) => (
            <NeedsYouItem
              key={row.session.id}
              row={row}
              state={state}
              primary={row === first}
            />
          ))}
        </ItemGroup>
      </Card>
    </section>
  );
}

/** A Needs you row's id, which a line can land on (ticket 852). */
export const needsYouRowId = (sessionId: string) => `needs-you-${sessionId}`;

function NeedsYouItem({
  row,
  state,
  primary,
}: {
  row: NeedsYouRow;
  state: AppState;
  primary: boolean;
}) {
  const { session, idea, workspace } = row;
  const answer = useAnswer();
  const flow = state.flows.find((each) => each.id === idea?.flowId);
  const stage = state.stages.find((each) => each.id === session.stageId);
  const where = [stage ? `${stage.name} stage` : null, workspace.name]
    .filter(Boolean)
    .join(" · ");
  return (
    <ListRow
      id={needsYouRowId(session.id)}
      className="pressable relative cursor-pointer gap-3"
    >
      <ItemContent className="min-w-0">
        <ItemTitle>
          {idea ? <FlowDot color={flow?.color ?? null} /> : null}
          {/* The Idea's name flies from the row to the Session's TopBar (Storyboard 1's thread). */}
          <span data-idea-title={idea?.id} className="min-w-0 truncate">
            {idea ? idea.title : "Skills setup"}
          </span>
          <RowMark row={row} />
        </ItemTitle>
        <ItemDescription className="truncate">{where}</ItemDescription>
      </ItemContent>
      <ItemActions className="shrink-0">
        {/* The whole row is this Button's target, so the row has one control (2.4). */}
        {row.kind === "ended" ? (
          <Ended row={row} primary={primary} />
        ) : (
          <Button
            variant={primary ? "default" : "outline"}
            className="pointer-coarse:h-11 after:absolute after:inset-0 after:content-['']"
            onClick={() => answer(session, idea?.id)}
          >
            {answerWords(session)}
          </Button>
        )}
      </ItemActions>
    </ListRow>
  );
}

/**
 * What a row's Session needs, beside its title: Waiting's or the Bell's icon in the Attention
 * colour, with its words for a screen reader (1.7), or, for one that ended by itself, `Exited` or
 * `Stopped` in words, since 1.7 names no icon for an end (ticket 472).
 */
function RowMark({ row }: { row: NeedsYouRow }) {
  if (row.kind === "ended")
    return (
      <span className="shrink-0 text-muted-foreground">
        {STATUS[statusOf(row.session)].label}
      </span>
    );
  return (
    <>
      <StatusMark state={row.kind} className="size-3.5 shrink-0 text-status-attention" />
      <span className="sr-only">{STATUS[row.kind].label}</span>
    </>
  );
}

/** A Session that ended by itself, fixed from its row: why, Carry on, and Open Session to look first. */
function Ended({ row, primary }: { row: NeedsYouRow; primary: boolean }) {
  const { session, idea } = row;
  const answer = useAnswer();
  const carrying = useCarryOn(session.id, { ideaId: session.ideaId });
  const why = session.gaveUpCarryingOn
    ? GAVE_UP_WORDS
    : (session.ending && endingWords(session.ending)) ||
      `${STATUS[statusOf(session)].label} by itself.`;
  return (
    <RowFix
      label="Carry on…"
      title={idea ? idea.title : "Skills setup"}
      why={why}
      variant={primary ? "default" : "secondary"}
    >
      <Button variant="outline" onClick={() => answer(session, idea?.id)}>
        Open Session
      </Button>
      <Callout error={carrying.error}>
        <HostButton busy={carrying.busy} onClick={() => void carrying.carryOn()}>
          <RotateCcw /> Carry on
        </HostButton>
      </Callout>
    </RowFix>
  );
}
