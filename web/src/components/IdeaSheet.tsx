import {
  ArrowRight,
  LifeBuoy,
  Lock,
  Play,
  RotateCcw,
  Square,
  SquareTerminal,
  Undo2,
} from "lucide-react";
import {
  type CSSProperties,
  createContext,
  Fragment,
  type ReactNode,
  useContext,
  useId,
  useRef,
  useState,
} from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import {
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { ItemActions, ItemContent, ItemGroup } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { Move, Session, SessionOpen } from "../../../src/shared/api.ts";
import {
  effectiveLaunchOptions,
  LAUNCH_OPTION_NAMES,
  type LaunchOptions,
} from "../../../src/shared/launch-options.ts";
import type { SessionPolicy } from "../../../src/shared/pipeline.ts";
import { isLocked, waitingOnWords } from "../../../src/shared/waiting.ts";
import { useAction, useFailureAt } from "../action";
import { timeWords } from "../ago";
import { type AppState, api, type Idea, type Workspace } from "../api";
import { stillOpenWords } from "../children";
import { stagger, useFirstDraw } from "../decoration";
import { useDeviceValue } from "../deviceStorage";
import {
  canCarryOn,
  carriedOnAfterLimitWords,
  endingWords,
  NOT_FOUND_WORDS,
  useCarryOn,
} from "../ending";
import { useGlide } from "../glide";
import { LAUNCH_OPTION_LABELS } from "../launchOptions";
import { contextFill, contextValueText } from "../meters";
import {
  compactsFirst,
  continuedSession,
  flowStarts,
  moveIdeaTo,
  moveOffers,
} from "../move";
import { openSessionUnfolded } from "../openSessionFold";
import { ideaFlow, ideaWhere, isQueued, moveLabel, placeLabel } from "../place";
import { navigate, routePath } from "../route";
import { openWithPromptTyped } from "../sessionView";
import { sessionLeads } from "../turn";
import {
  AppSheet,
  AppSheetBody,
  AppSheetContent,
  AppSheetDescription,
  AppSheetHeader,
  AppSheetTitle,
} from "./AppSheet";
import { Callout } from "./Callout";
import { ContextFill } from "./ContextMeter";
import { DeleteIdea } from "./DeleteIdea";
import { useConfirmFinish } from "./FinishConfirmation";
import { FlowStart } from "./FlowPicker";
import { FoldTrigger } from "./FoldTrigger";
import { HostButton } from "./HostWait";
import { ListRow, ListRowTitle } from "./ListRow";
import { MoveTo } from "./MoveTo";
import { NotAppliedNote } from "./NotAppliedNote";
import { issueRowSpeaks, OnGitHub } from "./OnGitHub";
import { Progress } from "./Progress";
import { RecoverPane } from "./RecoverPane";
import { RouteLabel } from "./RouteLabel";
import { SavedTextField } from "./SavedTextField";
import { SessionPolicyField } from "./SessionPolicyField";
import { SessionBadges, SessionRow } from "./SessionRow";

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
          <SheetOpening>
            {(opening) =>
              shown.idea ? (
                <IdeaPanes
                  key={shown.idea.id}
                  state={state}
                  workspace={workspace}
                  idea={shown.idea}
                  opening={opening}
                  onOpenIdea={onOpenIdea}
                  recovering={shown.recovering}
                  onRecover={onRecover}
                />
              ) : null
            }
          </SheetOpening>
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
function SheetOpening({ children }: { children: (opening: boolean) => ReactNode }) {
  return children(useFirstDraw({ after: "open" }));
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
      <AppSheetTitle className="tracking-title">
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
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                return;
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

/**
 * Runs a Move taken on the sheet, holding the sheet as the Owner pressed it until the Move
 * fails, ends without leaving, or the page change takes the sheet away (ticket 419).
 */
const HoldWhileMoving = createContext((work: Promise<unknown>) => work);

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
    <HoldWhileMoving.Provider value={holdWhile}>
      <IdeaDetails
        state={shown.state}
        workspace={workspace}
        idea={shown.idea}
        opening={opening}
        onOpenIdea={onOpenIdea}
        onRecover={() => onRecover(true)}
      />
    </HoldWhileMoving.Provider>
  );
}

/**
 * The sheet's sections in the job's order (ticket 454, ticket 179): what its agent did and where
 * that is on GitHub (ticket 456), then where it goes next, its progress, its fields, then the
 * rarer parts. Those there as the sheet opens rise in this order, a stagger step apart.
 */
/** The Routes shown as Buttons; the rest sit in Move to's list, as do every Stage (ticket 254). */
const ROUTE_BUTTONS = 2;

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

/** How a section of the sheet, and the Separator above it, rise in: its class and its step. */
type Rising = { className?: string; style?: CSSProperties };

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
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea;
  /** Whether the sheet is opening, so the sections there now rise in. */
  opening: boolean;
  onOpenIdea: (ideaId: string) => void;
  onRecover: () => void;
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
  const moving = heldWhileMoving(useFailureAt(), useContext(HoldWhileMoving));
  const continuedAt = (stageId: string | null | undefined) =>
    continuedSession(idea, stageId, state);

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
  const [atOpening] = useState(present);
  // The sections there at opening rise a step apart in the sheet's order, the first first.
  const rising = SECTION_STEPS.filter((name) => atOpening[name]);
  const riseOf = (name: Section, className?: string): Rising =>
    opening && atOpening[name]
      ? {
          className: cn(className, "decor-rise"),
          style: stagger(rising.indexOf(name), { after: "open" }),
        }
      : { className };
  // A Separator between sections, rising with the one under it; none above the first.
  const first = SECTION_STEPS.find((name) => present[name]);
  const separator = (name: Section) =>
    name === first ? null : <Separator {...riseOf(name)} />;
  // On GitHub, in whichever of its two places the Idea takes it.
  const onGitHub = (name: "github" | "githubUnderFields") => (
    <Placed name={name}>
      {separator(name)}
      <OnGitHub idea={idea} issuesUrl={workspace.issuesUrl} {...riseOf(name)} />
    </Placed>
  );
  // What lands in a section after the sheet has opened makes room by transform, so nothing under
  // it jumps (§1.6 rule 4, ticket 255): a decision's row as it is added, say. While the sections
  // rise, their rise is the motion, so nothing glides then.
  const body = useRef<HTMLDivElement>(null);
  const resting = useRef<HTMLDivElement>(null);
  useGlide(opening ? resting : body);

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
          <Placed name="session">
            <SessionRow session={last} stages={state.stages} {...riseOf("session")} />
          </Placed>
        ) : firstSession && stage ? (
          <Placed name="session">
            <FirstSessionRow
              idea={idea}
              workspace={workspace}
              stage={stage}
              primary={!present.note}
              {...riseOf("session")}
            />
          </Placed>
        ) : null}
        {present.note ? (
          <Placed name="note">
            {separator("note")}
            <div {...riseOf("note")}>
              <NotAppliedNote
                idea={idea}
                stages={state.stages}
                primary={!sessionLeads(last)}
              />
            </div>
          </Placed>
        ) : null}
        {present.github ? onGitHub("github") : null}
        <Placed name="moves">
          {separator("moves")}
          <IdeaMoves
            rise={riseOf("moves")}
            idea={idea}
            stages={state.stages}
            flows={state.flows}
            moving={moving}
            continuedAt={continuedAt}
            defaultAbove={sessionLeads(last) || firstSession || present.note}
            backTo={backTo}
            moveToBelow={present.moveTo}
          />
        </Placed>
        {present.progress ? (
          <Placed name="progress">
            {separator("progress")}
            <Progress
              {...riseOf("progress")}
              idea={idea}
              childIdeas={childIdeas}
              flows={state.flows}
              stages={state.stages}
              onOpenIdea={onOpenIdea}
              canAddDecision={canAddDecision}
              canBuildTickets={idea.doneAt === null && !workspace.missing}
            />
          </Placed>
        ) : null}
        {present.moveTo ? (
          <Placed name="moveTo">
            {separator("moveTo")}
            <MoveToSection
              rise={riseOf("moveTo")}
              idea={idea}
              stages={state.stages}
              flows={state.flows}
              moving={moving}
              continuedAt={continuedAt}
            />
          </Placed>
        ) : null}
        <Placed name="fields">
          {separator("fields")}
          <IdeaFields rise={riseOf("fields")} idea={idea}>
            {/* Starting is a queued Idea's job, so Move to sits one level down, under its fields
                (Storyboard 7, ticket 254). */}
            {isQueued(idea) ? (
              <MoveTo
                idea={idea}
                stages={state.stages}
                flows={state.flows}
                routes={[]}
                continuedAt={continuedAt}
                moving={moving}
                disabled={isLocked(idea)}
              />
            ) : null}
          </IdeaFields>
        </Placed>
        {present.githubUnderFields ? onGitHub("githubUnderFields") : null}
        <Placed name="open">
          {separator("open")}
          {stage ? (
            <OpenSession
              key={`${idea.id}:${stage.id}`}
              rise={riseOf("open")}
              idea={idea}
              workspace={workspace}
              stage={stage}
              last={last}
            />
          ) : (
            <p {...riseOf("open", "text-muted-foreground text-sm")}>
              {idea.doneAt !== null
                ? "The Idea is Done. Move it back onto a Stage to open a Session for it."
                : "Move the Idea onto a Stage to open a Session for it."}
            </p>
          )}
        </Placed>
        {present.history ? (
          <Placed name="history">
            {separator("history")}
            <History
              rise={riseOf("history")}
              moves={moves}
              opens={opens}
              sessions={sessions}
              latest={last?.id}
              stages={state.stages}
            />
          </Placed>
        ) : null}
        <Placed name="actions">
          {separator("actions")}
          <div {...riseOf("actions", "grid gap-2")}>
            {/* Recover means something only once the Idea has had a Session (ticket 257). */}
            {last || opens.length > 0 ? (
              <Button variant="outline" className="w-full" onClick={onRecover}>
                <LifeBuoy /> Recover
              </Button>
            ) : null}
            <DeleteIdea idea={idea} />
          </div>
        </Placed>
      </AppSheetBody>
    </>
  );
}

/**
 * One section of the sheet, with the Separator above it, named for the sheet's glides: when one
 * grows, those under it slide to their new places rather than jump (ticket 255).
 */
function Placed({ name, children }: { name: Section; children: ReactNode }) {
  return (
    <div data-glide={name} className="grid gap-5">
      {children}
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

/** Where the Idea goes next: what holds it, its Routes as Buttons and Move to (Storyboard 6). */
function IdeaMoves({
  rise,
  idea,
  stages,
  flows,
  moving,
  continuedAt,
  defaultAbove,
  backTo,
  moveToBelow,
}: {
  rise: Rising;
  /** Whether Move to sits in a section of its own, under Progress (ticket 632). */
  moveToBelow: boolean;
  /** A Done Idea's last Stage, which Move back returns it to, its sheet's one default. */
  backTo?: AppState["stages"][number];
  idea: Idea;
  stages: AppState["stages"];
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

  const confirmFinish = useConfirmFinish();
  // A child waiting on another decision can't be Moved (#91); a parent's Routes stay quiet
  // while its children are open, though it may still move on.
  const locked = isLocked(idea);
  const offers = locked ? [] : moveOffers(idea, stages, flows, confirmFinish);
  // The first Route and one more show as Buttons; the rest lead Move to (Storyboard 6, ticket
  // 254), so the Routes, a set that grows, never push the Idea out of the first screen.
  const buttons = offers.slice(0, ROUTE_BUTTONS);

  // From the Idea queue, the Flows to start on: picked from one list (ticket 253).
  const starts = locked ? [] : flowStarts(idea, flows);
  const childrenOpen = stillOpenWords(idea.children);
  const back = moving.at("back");
  return (
    <FieldGroup className={rise.className} style={rise.style}>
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
                    aria-describedby={continues ? noteId : undefined}
                    onClick={() => route.attempt(offer.take({ compactFirst }))}
                  >
                    <RouteLabel words={offer} />
                    {offer.targetLabel ? null : <ArrowRight />}
                  </HostButton>
                </Callout>
                {continues ? (
                  <p className="-mt-1 mb-1 flex flex-wrap items-center gap-x-2 text-muted-foreground text-xs">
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
              </Fragment>
            );
          })}
        </FieldSet>
      ) : null}
      {isQueued(idea) || moveToBelow ? null : (
        <IdeaMoveTo
          idea={idea}
          stages={stages}
          flows={flows}
          offers={offers}
          moving={moving}
          continuedAt={continuedAt}
        />
      )}
    </FieldGroup>
  );
}

/**
 * Move to, the way off the Routes to any Stage: its list leads with the Routes past the first
 * two (Storyboard 6, ticket 254). `offers` are the Idea's Routes, as `moveOffers` gives them.
 */
function IdeaMoveTo({
  idea,
  stages,
  flows,
  offers,
  moving,
  continuedAt,
  rise,
}: {
  idea: Idea;
  stages: AppState["stages"];
  flows: AppState["flows"];
  offers: ReturnType<typeof moveOffers>;
  moving: ReturnType<typeof useFailureAt>;
  continuedAt: (stageId: string | null | undefined) => Session | undefined;
  rise?: Rising;
}) {
  return (
    <div data-glide="move-to" className={rise?.className} style={rise?.style}>
      <MoveTo
        idea={idea}
        stages={stages}
        flows={flows}
        routes={offers.slice(ROUTE_BUTTONS)}
        continuedAt={continuedAt}
        moving={moving}
        disabled={isLocked(idea)}
      />
    </div>
  );
}

/** Move to in its own section, under Progress (ticket 632), with the Routes it leads with. */
function MoveToSection(props: Omit<Parameters<typeof IdeaMoveTo>[0], "offers">) {
  const confirmFinish = useConfirmFinish();
  const { idea, stages, flows } = props;
  const offers = isLocked(idea) ? [] : moveOffers(idea, stages, flows, confirmFinish);
  return <IdeaMoveTo {...props} offers={offers} />;
}

/**
 * The Idea's own fields, saved as they change: its Title and Notes. Its Issue is under On GitHub
 * (ticket 256).
 */
function IdeaFields({
  rise,
  idea,
  children,
}: {
  rise: Rising;
  idea: Idea;
  /** What sits under the fields: a queued Idea's Move to. */
  children?: ReactNode;
}) {
  return (
    <FieldGroup className={rise.className} style={rise.style}>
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

/**
 * The Session row of an Idea at a Stage with no Session yet (ticket 367, Storyboard 8 step 4):
 * its one next step, Start Session, the sheet's one default Button. It opens the Stage's first
 * Session, its Prompt typed in and unsent, and lands in it.
 */
function FirstSessionRow({
  idea,
  workspace,
  stage,
  primary,
  className,
  style,
}: {
  idea: Idea;
  workspace: Workspace;
  stage: AppState["stages"][number];
  /** Whether Start Session is the sheet's default: not while a change GitHub overruled leads. */
  primary: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const opening = useAction();
  const launch = effectiveLaunchOptions(stage.launch, workspace.overrides[stage.id]);
  const start = () =>
    void opening.run(async () => {
      const { sessionId } = await api.openSession(idea.id, { policy: "fresh" });
      openWithPromptTyped(sessionId, idea.id);
    });
  return (
    <section
      aria-label="Session"
      className={cn("grid gap-2 rounded-[10px] bg-shade-band p-3", className)}
      style={style}
    >
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <Badge variant="outline">No Session yet</Badge>
        <span className="min-w-0 max-w-full truncate">
          Session at {stage.name} · {launch.model}
        </span>
      </p>
      <Callout error={opening.error} className="justify-self-end">
        <HostButton
          variant={primary ? "default" : "outline"}
          className="pointer-coarse:h-11"
          busy={opening.busy}
          disabled={workspace.missing}
          onClick={start}
        >
          <Play /> Start Session
        </HostButton>
      </Callout>
    </section>
  );
}

/** Opening a Session by hand at the Idea's Stage, with a chosen Session policy, folded away. */
function OpenSession({
  rise,
  idea,
  workspace,
  stage,
  last,
}: {
  rise: Rising;
  idea: Idea;
  workspace: Workspace;
  stage: AppState["stages"][number];
  last: Session | undefined;
}) {
  const [policy, setPolicy] = useState<SessionPolicy>(last ? stage.policy : "fresh");
  const opening = useAction();
  const launch = effectiveLaunchOptions(stage.launch, workspace.overrides[stage.id]);
  // Opening by hand is the rare job, so it folds away; this Device keeps it open once opened
  // (ticket 257, design language 3.9).
  const open = useDeviceValue(openSessionUnfolded, (unfolded) => unfolded);

  const start = () =>
    void opening.run(async () => {
      const { sessionId } = await api.openSession(idea.id, { policy });
      openWithPromptTyped(sessionId);
    });

  const continuesRunning = policy === "continue" && last?.state === "running";

  return (
    <section className={rise.className} style={rise.style} aria-label="Open a Session">
      {/* The way to the latest Session is its row, at the top of the sheet (ticket 454). */}
      <Collapsible open={open} onOpenChange={(next) => openSessionUnfolded.set(next)}>
        <FoldTrigger>
          <span className="font-medium">Open a Session at {stage.name}…</span>
        </FoldTrigger>
        <CollapsibleContent className="grid gap-4 pt-2 pb-1 pl-6">
          <SessionPolicyField
            value={policy}
            onChange={setPolicy}
            canContinue={last !== undefined}
            lines={{
              fresh: "Starts a new Claude conversation.",
              continue:
                last?.state === "running"
                  ? "Carries on in the running Session."
                  : "Carries on the Idea's last conversation in a new Session.",
            }}
          >
            The {stage.name} Prompt is typed into Claude Code's input for you to edit and
            send.
            {last?.state === "running" ? (
              <ContextFill reading={last.context} className="mt-1 flex" />
            ) : null}
          </SessionPolicyField>
          {continuesRunning ? null : <LaunchSummary launch={launch} />}
          {/* Outline: the sheet keeps one default Button, its Session's or its first Route
              (design language 3.4, ticket 257). */}
          <Callout error={opening.error}>
            <HostButton
              variant="outline"
              onClick={start}
              busy={opening.busy}
              disabled={workspace.missing}
            >
              <Play /> {continuesRunning ? "Type into Session" : "Start Session"}
            </HostButton>
          </Callout>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}

/** The Launch options a new Session gets: the Stage's, with the Workspace's Overrides. */
function LaunchSummary({ launch }: { launch: LaunchOptions }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Launch options">
      {LAUNCH_OPTION_NAMES.map((name) => (
        <li key={name}>
          <Badge variant="outline">
            {LAUNCH_OPTION_LABELS[name]}: {launch[name]}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

/** Where the Idea has been: its Moves and Session opens, newest last. */
function History({
  rise,
  moves,
  opens,
  sessions,
  latest,
  stages,
}: {
  rise: Rising;
  moves: Move[];
  opens: SessionOpen[];
  sessions: Session[];
  /** The Idea's latest Session, whose controls are on its row at the top, not here. */
  latest: string | undefined;
  stages: AppState["stages"];
}) {
  const events = [
    ...moves.map((move) => ({ at: move.createdAt, move })),
    ...opens.map((open) => ({ at: open.createdAt, open })),
  ]
    // At the same moment a Move comes first: a Move is what opens a Session.
    .sort((a, b) => a.at - b.at || Number("open" in a) - Number("open" in b));
  // Opens arrive oldest first, so the last one seen for each Session is its newest.
  const newestOpen = new Map(opens.map((open) => [open.sessionId, open.id]));
  const firstOpen = new Map(
    [...opens].reverse().map((open) => [open.sessionId, open.id]),
  );
  return (
    <section
      className={cn("grid gap-2", rise.className)}
      style={rise.style}
      aria-label="History"
    >
      <h2 className="font-medium text-base tracking-title">History</h2>
      <ItemGroup>
        {events.map((event) =>
          "move" in event ? (
            <ListRow key={event.move.id}>
              <ItemContent className="min-w-0">
                <ListRowTitle className="block truncate">
                  {moveLabel(stages, event.move)}
                </ListRowTitle>
              </ItemContent>
              <ItemActions>
                <When at={event.at} />
              </ItemActions>
            </ListRow>
          ) : (
            <SessionItem
              key={event.open.id}
              open={event.open}
              session={sessions.find((s) => s.id === event.open.sessionId)}
              newest={newestOpen.get(event.open.sessionId) === event.open.id}
              controls={event.open.sessionId !== latest}
              first={firstOpen.get(event.open.sessionId) === event.open.id}
              stages={stages}
            />
          ),
        )}
      </ItemGroup>
    </section>
  );
}

/** A History row's time, relative within a day, then the date and time (issue 380). */
function When({ at }: { at: number }) {
  return (
    <time
      className="shrink-0 text-muted-foreground text-xs"
      dateTime={new Date(at).toISOString()}
    >
      {timeWords(at, Date.now())}
    </time>
  );
}

/** Carry on, on a stopped Session's row: a new Session where it left off, opened (ticket 149). */
function CarryOnButton({ carrying }: { carrying: ReturnType<typeof useCarryOn> }) {
  return (
    <Callout error={carrying.error}>
      <HostButton
        variant="ghost"
        size="icon"
        className="size-8"
        aria-label="Carry on"
        busy={carrying.busy}
        onClick={() => void carrying.carryOn()}
      >
        <RotateCcw />
      </HostButton>
    </Callout>
  );
}

/** A Session open in the History, with the Session's state and the controls it still has. */
function SessionItem({
  open,
  session,
  newest,
  controls,
  first,
  stages,
}: {
  open: SessionOpen;
  session: Session | undefined;
  /** Whether this is the Session's newest open, the one row that carries its state. */
  newest: boolean;
  /** Whether its controls show here: not for the latest Session, whose row has them (ticket 454). */
  controls: boolean;
  /** Whether this is the open that started the Session, which says how it started. */
  first: boolean;
  stages: AppState["stages"];
}) {
  const state = session?.state ?? "stopped";
  const carrying = useCarryOn(session?.id ?? "", { ideaId: session?.ideaId });
  const stopping = useAction();
  const why =
    newest && session?.ending && canCarryOn(session.ending)
      ? endingWords(session.ending)
      : "";
  return (
    <ListRow>
      <ItemContent className="min-w-0">
        {/* On a phone the badges and the title wrap, rather than push the sheet wider (ticket 341). */}
        <ListRowTitle className="flex-wrap">
          <SessionBadges session={session} marks={newest} />
          <span className="min-w-0 max-w-full truncate">
            Session at {placeLabel(stages, open.stageId)}
            {open.carriedOn ? ", carried on" : ""}
            {session ? ` · ${session.launch.model}` : ""}
          </span>
        </ListRowTitle>
        {/* The time under the title, so the row's buttons keep their place at any hour. */}
        <When at={open.createdAt} />
        {first && session?.conversationNotFound ? (
          <p className="text-muted-foreground text-sm">{NOT_FOUND_WORDS}</p>
        ) : null}
        {why ? <p className="text-muted-foreground text-sm">{why}</p> : null}
        {newest && session && session.carriedOnAfterLimitAt !== null ? (
          <p className="text-muted-foreground text-sm">
            {carriedOnAfterLimitWords(session.carriedOnAfterLimitAt)}
          </p>
        ) : null}
        {session && newest && state === "running" ? (
          <ContextFill reading={session.context} />
        ) : null}
      </ItemContent>
      <ItemActions className="shrink-0">
        {session && newest && controls && canCarryOn(session.ending) ? (
          <CarryOnButton carrying={carrying} />
        ) : null}
        {session && newest && controls && state !== "stopped" ? (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label="Open Session"
              onClick={() =>
                navigate(
                  { page: "terminal", sessionId: session.id },
                  null,
                  session.ideaId ?? undefined,
                )
              }
            >
              <SquareTerminal />
            </Button>
            <Callout error={stopping.error}>
              <HostButton
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="Close Session"
                busy={stopping.busy}
                onClick={() => void stopping.run(() => api.stopSession(session.id))}
              >
                <Square />
              </HostButton>
            </Callout>
          </>
        ) : null}
      </ItemActions>
    </ListRow>
  );
}
