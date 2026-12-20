import { LifeBuoy } from "lucide-react";
import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { isLocked } from "../../../src/shared/waiting.ts";
import { useFailureAt } from "../action";
import type { AppState, Idea, Workspace } from "../api";
import { stagger, useFirstDraw } from "../decoration";
import { useGlide } from "../glide";
import { continuedSession, moveLineAt, moveOffers } from "../move";
import { ideaFlow, ideaWhere, isQueued, routeLayout, routesOnSheet } from "../place";
import { isModifiedClick, routePath } from "../route";
import { sessionLeads } from "../turn";
import {
  AppSheet,
  AppSheetBody,
  AppSheetContent,
  AppSheetDescription,
  AppSheetHeader,
  AppSheetTitle,
} from "./AppSheet";
import { DeleteIdea } from "./DeleteIdea";
import { useConfirmFinish } from "./FinishConfirmation";
import { History } from "./IdeaHistory";
import { IdeaMoves } from "./IdeaMoves";
import { FirstSessionRow, OpenSession } from "./IdeaSessionStart";
import { MoveTo } from "./MoveTo";
import { NotAppliedNote } from "./NotAppliedNote";
import { issueRowSpeaks, OnGitHub } from "./OnGitHub";
import { RecoverPane } from "./RecoverPane";
import { SavedTextField } from "./SavedTextField";
import { SessionRow } from "./SessionRow";
import { TicketsAndChildren } from "./TicketsAndChildren";

/**
 * An Idea, opened: its details, where it is in the Pipeline, the Session to open at its Stage
 * and its History. The Session's Prompt and Launch options come from the Stage and the
 * Workspace's Overrides; the Prompt is edited in the terminal, before it is sent.
 */
export function IdeaSheet({
  state,
  workspace,
  idea,
  onOpenChange,
  onOpenIdea,
  recovering,
  onRecover,
  framed = false,
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea | undefined;
  onOpenChange: (open: boolean) => void;
  /** Opens another Idea's sheet in this one's place: a Child Idea's, from Progress. */
  onOpenIdea: (ideaId: string) => void;
  /** Whether Recover shows in place of the details, and the step into or out of it. */
  recovering: boolean;
  onRecover: (on: boolean) => void;
  /**
   * Whether the sheet arrives with its page, which is still crossing over: it shows its header
   * alone, so the move draws little and a Session's title can land on the sheet's (tickets 422
   * and 600), and its sections draw, and rise in, once the page has crossed.
   */
  framed?: boolean;
}) {
  // While it closes, the sheet shows what it showed last, its pane too, so it slides away whole
  // rather than emptying as it goes (ticket 191, design language 1.6).
  const [shown, setShown] = useState({ idea, recovering });
  if (idea && (idea !== shown.idea || recovering !== shown.recovering))
    setShown({ idea, recovering });
  return (
    <AppSheet open={idea !== undefined} onOpenChange={onOpenChange}>
      <AppSheetContent>
        {shown.idea && framed ? (
          shown.recovering ? null : (
            <IdeaHeader
              state={state}
              workspace={workspace}
              idea={shown.idea}
              onOpenIdea={onOpenIdea}
              framed
            />
          )
        ) : shown.idea ? (
          <OpeningPanes
            state={state}
            workspace={workspace}
            idea={shown.idea}
            onOpenIdea={onOpenIdea}
            recovering={shown.recovering}
            onRecover={onRecover}
          />
        ) : null}
      </AppSheetContent>
    </AppSheet>
  );
}

/**
 * Whether the sheet is opening, so the sections there now rise in once it has slid up: on
 * opening only, never on a refresh from the Host, nor when another Idea's sheet or Recover takes
 * its place, whose content slides in instead (tickets 243 and 468, design language 3.12).
 */
function OpeningPanes(props: Omit<Parameters<typeof IdeaPanes>[0], "opening">) {
  const opening = useFirstDraw({ after: "open" });
  return <IdeaPanes key={props.idea.id} {...props} opening={opening} />;
}

/**
 * The sheet's header: the Idea's title in its Flow's wash, where it is, and the parent a Child
 * Idea is under. Drawn alone while the sheet arrives with its board from a Session's page, so the
 * Session's title can land on it as the page crosses over (ticket 600).
 */
function IdeaHeader({
  state,
  workspace,
  idea,
  onOpenIdea,
  framed = false,
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea;
  onOpenIdea: (ideaId: string) => void;
  /** Shown alone while the page crosses over, its sections still to draw (ticket 600). */
  framed?: boolean;
}) {
  const parent = state.ideas.find((each) => each.id === idea.parentId);
  // The sheet opens in its Flow's colour: a wash, a surface, so the text keeps its own. Its text
  // stops short of the Close button, so no line runs under it.
  return (
    <AppSheetHeader
      // A band, the sheet's own ground for its header, under the Flow's wash (ticket 351).
      className="decor-wash bg-shade-band pr-10"
      style={washOf(idea, state.flows)}
      data-framed={framed ? "" : undefined}
    >
      <AppSheetTitle>
        {/* Sized to its words: a page change carries them to and from the Session's title. */}
        <span data-idea-title={idea.id} className="inline-block max-w-full">
          {idea.title}
        </span>
      </AppSheetTitle>
      <AppSheetDescription>
        {ideaWhere(state.stages, idea, workspace.name)}
      </AppSheetDescription>
      {parent ? (
        // A Child Idea names its parent; its sheet's content crosses over in this one's place,
        // since sheets never stack (ticket 367, design language 2.1).
        <p className="text-sm">
          <a
            className="text-primary underline-offset-4 hover:underline"
            href={routePath({
              page: "workspace",
              workspaceId: workspace.id,
              ideaId: parent.id,
            })}
            onClick={(event) => {
              if (isModifiedClick(event)) return;
              event.preventDefault();
              onOpenIdea(parent.id);
            }}
          >
            Under {parent.title}
          </a>
        </p>
      ) : null}
    </AppSheetHeader>
  );
}

/** The Idea's details, or Recover in their place: sheets are never stacked (design language). */
function IdeaPanes({
  state,
  workspace,
  idea,
  opening,
  onOpenIdea,
  recovering,
  onRecover,
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea;
  /** Whether the sheet is opening, so the sections there now rise in. */
  opening: boolean;
  onOpenIdea: (ideaId: string) => void;
  recovering: boolean;
  onRecover: (on: boolean) => void;
}) {
  // While a Move taken here is under way, the moved Idea can arrive before its answer: the
  // sheet keeps what it showed, so nothing on it moves as the page leaves (§1.6 rule 5).
  const [held, setHeld] = useState<{ state: AppState; idea: Idea }>();
  const shown = held ?? { state, idea };
  const holdWhile = (work: Promise<unknown>) => {
    const from = window.location.pathname;
    setHeld({ state, idea });
    return work.then(
      () => {
        // A Move that lands goes to the Session's page: the sheet leaves as it was.
        if (window.location.pathname === from) setHeld(undefined);
      },
      (caught: unknown) => {
        setHeld(undefined);
        throw caught;
      },
    );
  };
  return recovering ? (
    <RecoverPane
      idea={idea}
      wash={washOf(idea, state.flows)}
      onBack={() => onRecover(false)}
    />
  ) : (
    <IdeaDetails
      state={shown.state}
      workspace={workspace}
      idea={shown.idea}
      opening={opening}
      onOpenIdea={onOpenIdea}
      onRecover={() => onRecover(true)}
      holdWhile={holdWhile}
    />
  );
}

/**
 * The sheet's sections in the job's order (ticket 454, ticket 179): what its agent did and where
 * that is on GitHub (ticket 456), then where it goes next, its progress, its fields, then the
 * rarer parts. Those there as the sheet opens rise in this order, a stagger step apart.
 */
const SECTION_STEPS = [
  "session",
  "note",
  "github",
  "moves",
  "progress",
  "moveTo",
  "fields",
  "githubUnderFields",
  "open",
  "history",
  "actions",
] as const;
type Section = (typeof SECTION_STEPS)[number];

/**
 * The header's wash in the Idea's Flow colour, the colour its chip's dot shows: Decor blue for
 * an Idea in the Idea queue, Done or on no Flow (ticket 243, design language 3.12).
 */
function washOf(idea: Idea, flows: AppState["flows"]): CSSProperties {
  const flow = ideaFlow(idea, flows);
  return flow
    ? ({ "--decor-wash-colour": `var(--flow-${flow.color})` } as CSSProperties)
    : {};
}

function IdeaDetails({
  state,
  workspace,
  idea,
  opening,
  onOpenIdea,
  onRecover,
  holdWhile,
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea;
  /** Whether the sheet is opening, so the sections there now rise in. */
  opening: boolean;
  onOpenIdea: (ideaId: string) => void;
  onRecover: () => void;
  /**
   * Runs a Move taken on the sheet, holding the sheet as the Owner pressed it until the Move
   * fails, ends without leaving, or the page change takes the sheet away (ticket 419).
   */
  holdWhile: (work: Promise<unknown>) => Promise<unknown>;
}) {
  const stage = state.stages.find((s) => s.id === idea.stageId);
  const sessions = state.sessions
    .filter((s) => s.ideaId === idea.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const last = sessions[0];
  const moves = state.moves.filter((m) => m.ideaId === idea.id);
  const opens = state.sessionOpens.filter((o) => o.ideaId === idea.id);
  // A Done Idea's way back: the Stage its Finish left (ticket 366, Storyboard 9 step 4).
  const finishedFrom =
    idea.doneAt === null
      ? undefined
      : moves.filter((move) => move.toDone).sort((a, b) => b.createdAt - a.createdAt)[0]
          ?.fromStageId;
  const backTo = state.stages.find((each) => each.id === finishedFrom);
  const childIdeas = state.ideas.filter((each) => each.parentId === idea.id);
  // At a Stage with no Session yet, the Idea's one next step is to open it (ticket 367).
  const firstSession = last === undefined && stage !== undefined && idea.doneAt === null;
  // The sheet's Moves share one busy state, so one runs at a time, and each failure shows at its
  // own control (tickets 170, 205), Move to's too where it sits under the fields.
  const moving = heldWhileMoving(useFailureAt(), holdWhile);
  const continuedAt = (stageId: string | null | undefined) =>
    continuedSession(idea, stageId, state);
  const lineAt = (stageId: string | null | undefined, compacts: boolean) =>
    moveLineAt(idea, stageId, state, compacts);
  // The option picked at a fork (ticket 896): the sheet's state, so the lines landing under its
  // Button glide what is below them aside (§1.6 rule 4). It holds for the Stage it was picked at
  // only.
  const [forkPick, setForkPick] = useState<{ stageId: string | null; key: string }>();
  const picked = forkPick?.stageId === idea.stageId ? forkPick.key : undefined;
  const confirmFinish = useConfirmFinish();
  // A child waiting on another decision can't be Moved (#91); a parent's Routes stay quiet
  // while its children are open, though it may still move on.
  const locked = isLocked(idea);
  // How the Routes show, worked out once for the Moves and Move to alike (ADR 0072).
  const layout = routeLayout(
    locked ? [] : moveOffers(idea, state.stages, state.flows, confirmFinish),
  );

  // On GitHub leads with the evidence of a verdict, once a PR closes the Issue (Storyboard 5).
  // Before that it holds the Issue's row alone, a link out, so it sits under the fields, as a
  // queued Idea's does (Storyboard 7), unless the Issue has something to say: status sits on
  // the thing (principle 17; ticket 632).
  const issueUnderFields =
    idea.pullRequest === null && (isQueued(idea) || !issueRowSpeaks(idea));
  // The sections there when the sheet opens rise in, each with the Separator above it, at its
  // own step in the sheet's order; one that arrives later, with new state, just shows.
  // A decision goes under the Idea's Issue, so only while it has one and isn't Done (ticket 91).
  const canAddDecision = Boolean(idea.issue) && idea.doneAt === null;
  const progress =
    idea.tickets.length > 0 ||
    idea.children.total > 0 ||
    childIdeas.length > 0 ||
    canAddDecision;
  const present: Record<Section, boolean> = {
    session: last !== undefined || firstSession,
    note: idea.notApplied.length > 0,
    github: !issueUnderFields,
    moves: true,
    progress,
    // Move to, the way off the Routes to any Stage, is rarer than the Idea's own Tickets and
    // Children, so with Progress it sits under it (ticket 632); with none, under the Routes. A
    // queued Idea's sits under its fields (Storyboard 7).
    moveTo: progress && !isQueued(idea),
    fields: true,
    githubUnderFields: issueUnderFields,
    open: true,
    history: opens.length > 0 || moves.length > 0,
    actions: true,
  };
  // Move to, the way off the Routes to any Stage, leads its list with the Routes past the first
  // two (Storyboard 6, ticket 254). Starting is a queued Idea's job, so its Move to sits one
  // level down, under its fields (Storyboard 7); else it ends the Routes or, with Progress, has
  // a section of its own under it (ticket 632).
  const moveToIn = isQueued(idea) ? "fields" : present.moveTo ? "moveTo" : "moves";
  const moveTo = (
    <MoveTo
      idea={idea}
      stages={state.stages}
      flows={state.flows}
      routes={moveToIn === "fields" ? [] : routesOnSheet(layout).rest}
      continuedAt={continuedAt}
      moving={moving}
      disabled={locked}
    />
  );
  const [atOpening] = useState(present);
  // The sections there at opening rise a step apart in the sheet's order, the first first.
  const rising = SECTION_STEPS.filter((name) => atOpening[name]);
  const section = (name: Section) => ({
    name,
    separated: name !== first,
    rise:
      opening && atOpening[name]
        ? stagger(rising.indexOf(name), { after: "open" })
        : undefined,
  });
  // The first section there has no Separator above it.
  const first = SECTION_STEPS.find((name) => present[name]);
  // On GitHub, in whichever of its two places the Idea takes it.
  const onGitHub = (name: "github" | "githubUnderFields") => (
    <SheetSection {...section(name)}>
      <OnGitHub idea={idea} issuesUrl={workspace.issuesUrl} />
    </SheetSection>
  );
  // What lands in a section after the sheet has opened makes room by transform, so nothing under
  // it jumps (§1.6 rule 4, ticket 255): a decision's row as it is added, say. While the sections
  // rise, their rise is the motion, so nothing glides then.
  const body = useRef<HTMLDivElement>(null);
  useGlide(body, { off: opening });

  return (
    <>
      <IdeaHeader
        state={state}
        workspace={workspace}
        idea={idea}
        onOpenIdea={onOpenIdea}
      />
      <AppSheetBody ref={body}>
        {last ? (
          <SheetSection {...section("session")}>
            <SessionRow session={last} stages={state.stages} />
          </SheetSection>
        ) : firstSession && stage ? (
          <SheetSection {...section("session")}>
            <FirstSessionRow
              idea={idea}
              workspace={workspace}
              stage={stage}
              primary={!present.note}
            />
          </SheetSection>
        ) : null}
        {present.note ? (
          <SheetSection {...section("note")}>
            <NotAppliedNote
              idea={idea}
              stages={state.stages}
              primary={!sessionLeads(last)}
            />
          </SheetSection>
        ) : null}
        {present.github ? onGitHub("github") : null}
        <SheetSection {...section("moves")}>
          <IdeaMoves
            idea={idea}
            flows={state.flows}
            layout={layout}
            confirmFinish={confirmFinish}
            moving={moving}
            continuedAt={continuedAt}
            lineAt={lineAt}
            picked={picked}
            onPick={(key) => setForkPick({ stageId: idea.stageId, key })}
            defaultAbove={sessionLeads(last) || firstSession || present.note}
            backTo={backTo}
            moveTo={moveToIn === "moves" ? moveTo : null}
          />
        </SheetSection>
        {present.progress ? (
          <SheetSection {...section("progress")}>
            <TicketsAndChildren
              idea={idea}
              childIdeas={childIdeas}
              flows={state.flows}
              stages={state.stages}
              onOpenIdea={onOpenIdea}
              canAddDecision={canAddDecision}
              canBuildTickets={idea.doneAt === null && !workspace.missing}
            />
          </SheetSection>
        ) : null}
        {moveToIn === "moveTo" ? (
          <SheetSection {...section("moveTo")}>
            <div data-glide="move-to">{moveTo}</div>
          </SheetSection>
        ) : null}
        <SheetSection {...section("fields")}>
          <IdeaFields idea={idea}>{moveToIn === "fields" ? moveTo : null}</IdeaFields>
        </SheetSection>
        {present.githubUnderFields ? onGitHub("githubUnderFields") : null}
        <SheetSection {...section("open")}>
          {stage ? (
            <OpenSession
              key={`${idea.id}:${stage.id}`}
              idea={idea}
              workspace={workspace}
              stage={stage}
              last={last}
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              {idea.doneAt !== null
                ? "The Idea is Done. Move it back onto a Stage to open a Session for it."
                : "Move the Idea onto a Stage to open a Session for it."}
            </p>
          )}
        </SheetSection>
        {present.history ? (
          <SheetSection {...section("history")}>
            <History
              moves={moves}
              opens={opens}
              sessions={sessions}
              latest={last?.id}
              stages={state.stages}
            />
          </SheetSection>
        ) : null}
        <SheetSection {...section("actions")}>
          <div className="grid gap-2">
            {/* Recover means something only once the Idea has had a Session (ticket 257). */}
            {last || opens.length > 0 ? (
              <Button variant="outline" className="w-full" onClick={onRecover}>
                <LifeBuoy /> Recover
              </Button>
            ) : null}
            <DeleteIdea idea={idea} />
          </div>
        </SheetSection>
      </AppSheetBody>
    </>
  );
}

/**
 * One section of the sheet, with the Separator above it unless it is the first, named for the
 * sheet's glides: when one grows, those under it slide to their new places rather than jump
 * (ticket 255). With `rise`, its step in the sheet's order, it and its Separator rise in.
 */
function SheetSection({
  name,
  separated,
  rise,
  children,
}: {
  name: Section;
  separated: boolean;
  rise: CSSProperties | undefined;
  children: ReactNode;
}) {
  const rising = rise ? "decor-rise" : undefined;
  return (
    <div data-glide={name} className="grid gap-5">
      {separated ? <Separator className={rising} style={rise} /> : null}
      <div className={rising} style={rise}>
        {children}
      </div>
    </div>
  );
}

/** The sheet's Moves, each run while the sheet holds as the Owner pressed it (ticket 419). */
function heldWhileMoving(
  moving: ReturnType<typeof useFailureAt>,
  holdWhile: (work: Promise<unknown>) => Promise<unknown>,
): ReturnType<typeof useFailureAt> {
  return {
    ...moving,
    at: (key) => {
      const control = moving.at(key);
      return { ...control, attempt: (work) => control.attempt(holdWhile(work)) };
    },
  };
}

/**
 * The Idea's own fields, saved as they change: its Title and Notes. Its Issue is under On GitHub
 * (ticket 256).
 */
function IdeaFields({
  idea,
  children,
}: {
  idea: Idea;
  /** What sits under the fields: a queued Idea's Move to. */
  children?: ReactNode;
}) {
  return (
    <FieldGroup>
      <SavedTextField
        id="idea-title"
        label="Title"
        required
        at={{ on: "idea", id: idea.id, field: "title" }}
        saved={idea.title}
      />
      <SavedTextField
        id="idea-notes"
        label="Notes"
        kind="prose"
        placeholder="Anything Claude should know"
        at={{ on: "idea", id: idea.id, field: "notes" }}
        saved={idea.notes}
      />
      {children}
    </FieldGroup>
  );
}
