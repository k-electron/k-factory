import {
  ArrowRight,
  LifeBuoy,
  Lock,
  Play,
  RotateCcw,
  Square,
  TerminalSquare,
  TriangleAlert,
} from "lucide-react";
import { type CSSProperties, Fragment, useEffect, useId, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemActions, ItemContent, ItemGroup } from "@/components/ui/item";
import { Select, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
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
import { type AppState, api, type Idea, type Workspace } from "../api";
import { ATTENTION_WORDS } from "../attention";
import { stillOpenWords } from "../children";
import { stagger, useFirstDraw } from "../decoration";
import {
  canCarryOn,
  endingWords,
  NOT_FOUND_WORDS,
  sessionLabel,
  useCarryOn,
} from "../ending";
import { NOT_SYNCED_SHEET, notAppliedWords, unknownStageWords } from "../githubStatus";
import { LAUNCH_OPTION_LABELS } from "../launchOptions";
import { contextFill, contextValueText } from "../meters";
import {
  continuedSession,
  flowStarts,
  moveIdeaTo,
  moveOffers,
  moveTargets,
} from "../move";
import { isQueued, moveLabel, pickerValueOf, placeLabel } from "../place";
import { navigate } from "../route";
import { openWithPromptTyped } from "../sessionView";
import { AddDecision } from "./AddDecision";
import { AppSheetBody, AppSheetContent } from "./AppSheet";
import { Callout } from "./Callout";
import { ContextFill } from "./ContextMeter";
import { DeleteIdea } from "./DeleteIdea";
import { useConfirmFinish } from "./FinishConfirmation";
import { FlowStart } from "./FlowPicker";
import { HostButton, HostSelectTrigger } from "./HostWait";
import { ListRow, ListRowTitle } from "./ListRow";
import { RecoverPane } from "./RecoverPane";
import { RouteLabel } from "./RouteLabel";
import { SessionPolicyField } from "./SessionPolicyField";
import { TicketList } from "./TicketList";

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
  recovering,
  onRecover,
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea | undefined;
  onOpenChange: (open: boolean) => void;
  /** Whether Recover shows in place of the details, and the step into or out of it. */
  recovering: boolean;
  onRecover: (on: boolean) => void;
}) {
  return (
    <Sheet open={idea !== undefined} onOpenChange={onOpenChange}>
      <AppSheetContent>
        {idea ? (
          <IdeaPanes
            key={idea.id}
            state={state}
            workspace={workspace}
            idea={idea}
            recovering={recovering}
            onRecover={onRecover}
          />
        ) : null}
      </AppSheetContent>
    </Sheet>
  );
}

/** The Idea's details, or Recover in their place: sheets are never stacked (design language). */
function IdeaPanes({
  state,
  workspace,
  idea,
  recovering,
  onRecover,
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea;
  recovering: boolean;
  onRecover: (on: boolean) => void;
}) {
  // The sections rise in once the sheet has slid up, on opening only: never on a refresh from
  // the Host, nor on coming back from Recover (ticket 243, design language 3.12).
  const opening = useFirstDraw({ after: "open" });
  return recovering ? (
    <RecoverPane idea={idea} onBack={() => onRecover(false)} />
  ) : (
    <IdeaDetails
      state={state}
      workspace={workspace}
      idea={idea}
      opening={opening}
      onRecover={() => onRecover(true)}
    />
  );
}

/** The sheet's sections in order: each rises at its own step, six steps in all. */
const SECTION_STEPS = [
  "fields",
  "tickets",
  "decision",
  "session",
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
  const flow =
    isQueued(idea) || idea.doneAt !== null
      ? undefined
      : flows.find((each) => each.id === idea.flowId);
  return flow
    ? ({ "--decor-wash-colour": `var(--flow-${flow.color})` } as CSSProperties)
    : {};
}

function IdeaDetails({
  state,
  workspace,
  idea,
  opening,
  onRecover,
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea;
  /** Whether the sheet is opening, so the sections there now rise in. */
  opening: boolean;
  onRecover: () => void;
}) {
  const stage = state.stages.find((s) => s.id === idea.stageId);
  const sessions = state.sessions
    .filter((s) => s.ideaId === idea.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const last = sessions[0];
  const moves = state.moves.filter((m) => m.ideaId === idea.id);
  const opens = state.sessionOpens.filter((o) => o.ideaId === idea.id);

  // The sections there when the sheet opens rise in, each with the Separator above it, at its
  // own step in the sheet's order; one that arrives later, with new state, just shows.
  const present = {
    fields: true,
    tickets: idea.tickets.length > 0,
    decision: Boolean(idea.issue) && idea.doneAt === null,
    session: true,
    history: opens.length > 0 || moves.length > 0,
    actions: true,
  };
  const [atOpening] = useState(present);
  const riseOf = (name: Section, className?: string): Rising =>
    opening && atOpening[name]
      ? {
          className: cn(className, "decor-rise"),
          style: stagger(SECTION_STEPS.indexOf(name), { after: "open" }),
        }
      : { className };
  const separator = (name: Section) => <Separator {...riseOf(name)} />;

  return (
    <>
      {/* The sheet opens in its Flow's colour: a wash, a surface, so the text keeps its own. */}
      {/* Its text stops short of the Close button, so no line runs under it. */}
      <SheetHeader className="decor-wash pr-10" style={washOf(idea, state.flows)}>
        <SheetTitle className="tracking-title">
          {/* Sized to its words: a Move's page change carries them to the Session's title. */}
          <span data-idea-title={idea.id} className="inline-block max-w-full">
            {idea.title}
          </span>
        </SheetTitle>
        <SheetDescription>
          {idea.doneAt !== null
            ? "Done"
            : stage
              ? `${stage.name} stage`
              : "In the Idea queue"}{" "}
          · {workspace.name}
        </SheetDescription>
      </SheetHeader>
      <AppSheetBody>
        <IdeaFields
          rise={riseOf("fields")}
          idea={idea}
          stages={state.stages}
          flows={state.flows}
          continuedAt={(stageId) => continuedSession(idea, stageId, state)}
        />
        {present.tickets ? (
          <>
            {separator("tickets")}
            <div {...riseOf("tickets")}>
              <TicketList tickets={idea.tickets} />
            </div>
          </>
        ) : null}
        {present.decision ? (
          <>
            {separator("decision")}
            <div {...riseOf("decision")}>
              <AddDecision idea={idea} flows={state.flows} />
            </div>
          </>
        ) : null}
        {separator("session")}
        {stage ? (
          <OpenSession
            key={`${idea.id}:${stage.id}`}
            rise={riseOf("session")}
            idea={idea}
            workspace={workspace}
            stage={stage}
            last={last}
          />
        ) : (
          <p {...riseOf("session", "text-muted-foreground text-sm")}>
            {idea.doneAt !== null
              ? "The Idea is Done. Move it back onto a Stage to open a Session for it."
              : "Move the Idea onto a Stage to open a Session for it."}
          </p>
        )}
        {present.history ? (
          <>
            {separator("history")}
            <History
              rise={riseOf("history")}
              moves={moves}
              opens={opens}
              sessions={sessions}
              stages={state.stages}
            />
          </>
        ) : null}
        {separator("actions")}
        <div {...riseOf("actions", "grid gap-2")}>
          <Button variant="outline" className="w-full" onClick={onRecover}>
            <LifeBuoy /> Recover
          </Button>
          <DeleteIdea idea={idea} />
        </div>
      </AppSheetBody>
    </>
  );
}

function IdeaFields({
  rise,
  idea,
  stages,
  flows,
  continuedAt,
}: {
  rise: Rising;
  idea: Idea;
  stages: AppState["stages"];
  flows: AppState["flows"];
  /** The running Session a Move onto that Stage would carry on, if any (ticket 167). */
  continuedAt: (stageId: string | null | undefined) => Session | undefined;
}) {
  const noteIds = useId();
  const [title, setTitle] = useState(idea.title);
  const [notes, setNotes] = useState(idea.notes);
  const [issue, setIssue] = useState(idea.issue);
  // Another Device may change the Idea; take its values unless this one is mid-edit.
  useEffect(() => setTitle(idea.title), [idea.title]);
  useEffect(() => setNotes(idea.notes), [idea.notes]);
  useEffect(() => setIssue(idea.issue), [idea.issue]);

  // A failed save or Move says why at its own control, and keeps what was typed (tickets 170, 205).
  // A failed Move shows at the Route or the picker it came from (ticket 205).
  const moving = useFailureAt();
  const picking = moving.at("picker");
  const savingTitle = useAction();
  const savingNotes = useAction();
  const savingIssue = useAction();
  const save = (
    saving: ReturnType<typeof useAction>,
    change: { title?: string; notes?: string; issue?: string },
  ) => void saving.run(() => api.updateIdea(idea.id, change));

  const confirmFinish = useConfirmFinish();
  // A child waiting on another decision can't be Moved (#91); a parent's Routes stay quiet
  // while its children are open, though it may still move on.
  const locked = isLocked(idea);
  const offers = locked ? [] : moveOffers(idea, stages, flows, confirmFinish);
  // From the Idea queue, the Flows to start on: picked from one list (ticket 253).
  const starts = locked ? [] : flowStarts(idea, flows);
  const childrenOpen = stillOpenWords(idea.children);
  return (
    <FieldGroup className={rise.className} style={rise.style}>
      {locked ? (
        <Alert>
          <Lock />
          <AlertTitle>Waits on {waitingOnWords(idea)}</AlertTitle>
          <AlertDescription>It can move once that closes on GitHub.</AlertDescription>
        </Alert>
      ) : null}
      {childrenOpen ? (
        <FieldDescription>{childrenOpen}, so the next step can wait.</FieldDescription>
      ) : null}
      {offers.length > 0 || starts.length > 0 ? (
        <FieldSet className="gap-2">
          <FieldLegend className="sr-only">Routes</FieldLegend>
          {starts.length > 0 ? (
            <FlowStart
              idea={idea}
              flows={starts}
              moving={moving}
              primary={!childrenOpen}
            />
          ) : null}
          {offers.map((offer, index) => {
            const route = moving.at(offer.key);
            // Carrying on a running Session, its context fill decides Continue or Fresh.
            const continues = continuedAt(offer.toStageId);
            const noteId = `${noteIds}-${offer.key}`;
            return (
              <Fragment key={offer.key}>
                <Callout error={route.error}>
                  <HostButton
                    size="lg"
                    variant={index === 0 && !childrenOpen ? "default" : "outline"}
                    className="w-full"
                    disabled={moving.busy}
                    aria-describedby={continues ? noteId : undefined}
                    onClick={() => route.attempt(offer.take())}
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
                  </p>
                ) : null}
              </Fragment>
            );
          })}
        </FieldSet>
      ) : null}
      <Field>
        <FieldLabel htmlFor="idea-stage">Stage</FieldLabel>
        <Select
          value={pickerValueOf(idea)}
          disabled={locked || moving.busy}
          onValueChange={(value) =>
            picking.attempt(moveIdeaTo(idea, value, confirmFinish))
          }
        >
          <Callout error={picking.error}>
            <HostSelectTrigger id="idea-stage" className="w-full">
              <SelectValue />
            </HostSelectTrigger>
          </Callout>
          <SelectContent>
            {moveTargets(idea, stages).map((target) => (
              <SelectItem key={target.value} value={target.value}>
                {target.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="idea-title">Title</FieldLabel>
        <Callout error={savingTitle.error}>
          <Input
            id="idea-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() =>
              title.trim() && title !== idea.title && save(savingTitle, { title })
            }
          />
        </Callout>
      </Field>
      <Field>
        <FieldLabel htmlFor="idea-notes">Notes</FieldLabel>
        <Callout error={savingNotes.error}>
          <Textarea
            id="idea-notes"
            rows={3}
            placeholder="Anything Claude should know"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            onBlur={() => notes !== idea.notes && save(savingNotes, { notes })}
          />
        </Callout>
      </Field>
      <Field>
        <FieldLabel htmlFor="idea-issue">Issue</FieldLabel>
        <Callout error={savingIssue.error}>
          <Input
            id="idea-issue"
            placeholder="Opened when the Idea is added"
            autoCapitalize="off"
            value={issue}
            onChange={(event) => setIssue(event.target.value)}
            onBlur={() => issue !== idea.issue && save(savingIssue, { issue })}
          />
        </Callout>
        {idea.issueError && (
          <FieldDescription>No Issue was opened: {idea.issueError}</FieldDescription>
        )}
        {idea.unknownStage && (
          <FieldDescription>{unknownStageWords(idea.unknownStage)}</FieldDescription>
        )}
        {idea.unsynced && <FieldDescription>{NOT_SYNCED_SHEET}</FieldDescription>}
        {idea.linkError && (
          <FieldDescription>
            {idea.linkError}. It tries again on the next sync.
          </FieldDescription>
        )}
      </Field>
      {idea.notApplied.length > 0 ? <NotAppliedNote idea={idea} /> : null}
    </FieldGroup>
  );
}

/**
 * The board changes a sync didn't apply because GitHub changed the same field first (#89), with
 * the board's text of an overruled edit, until the Owner dismisses them.
 */
function NotAppliedNote({ idea }: { idea: Idea }) {
  const dismissing = useAction();
  return (
    <Alert variant="destructive">
      <TriangleAlert />
      <AlertDescription className="gap-2">
        {idea.notApplied.map((edit) => {
          const { text, yours } = notAppliedWords(edit);
          return (
            <div key={edit.field} className="grid gap-1">
              <p>{text}</p>
              {yours === undefined ? null : (
                <p className="whitespace-pre-wrap text-muted-foreground">
                  Yours was: {yours}
                </p>
              )}
            </div>
          );
        })}
        <Callout error={dismissing.error}>
          <HostButton
            variant="outline"
            className="justify-self-start pointer-coarse:h-11"
            disabled={dismissing.busy}
            onClick={() => void dismissing.run(() => api.dismissNotApplied(idea.id))}
          >
            Dismiss
          </HostButton>
        </Callout>
      </AlertDescription>
    </Alert>
  );
}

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

  const open = () =>
    void opening.run(async () => {
      const { sessionId } = await api.openSession(idea.id, { policy });
      openWithPromptTyped(sessionId);
    });

  const continuesRunning = policy === "continue" && last?.state === "running";

  return (
    <section
      className={cn("grid gap-4", rise.className)}
      style={rise.style}
      aria-label="Open a Session"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium">{stage.name}: open a Session</h2>
        {last && last.state !== "stopped" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              navigate({ page: "terminal", sessionId: last.id }, null, idea.id)
            }
          >
            <TerminalSquare /> Terminal
          </Button>
        ) : null}
      </div>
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
      <Callout error={opening.error}>
        <HostButton onClick={open} disabled={opening.busy || workspace.missing}>
          <Play /> {continuesRunning ? "Type into Session" : "Start Session"}
        </HostButton>
      </Callout>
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
  stages,
}: {
  rise: Rising;
  moves: Move[];
  opens: SessionOpen[];
  sessions: Session[];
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
      <h2 className="font-medium">History</h2>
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
              first={firstOpen.get(event.open.sessionId) === event.open.id}
              stages={stages}
            />
          ),
        )}
      </ItemGroup>
    </section>
  );
}

function When({ at }: { at: number }) {
  return (
    <time
      className="shrink-0 text-muted-foreground text-xs"
      dateTime={new Date(at).toISOString()}
    >
      {new Date(at).toLocaleString()}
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
        disabled={carrying.busy}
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
  first,
  stages,
}: {
  open: SessionOpen;
  session: Session | undefined;
  /** Whether this is the Session's newest open, the one row that carries its controls. */
  newest: boolean;
  /** Whether this is the open that started the Session, which says how it started. */
  first: boolean;
  stages: AppState["stages"];
}) {
  const state = session?.state ?? "stopped";
  const carrying = useCarryOn(session?.id ?? "");
  const stopping = useAction();
  const why =
    newest && session?.ending && canCarryOn(session.ending)
      ? endingWords(session.ending)
      : "";
  return (
    <ListRow>
      <ItemContent className="min-w-0">
        <ListRowTitle>
          <Badge variant={state === "stopped" ? "outline" : "secondary"}>
            {sessionLabel(session)}
          </Badge>
          {session?.attention && newest ? (
            <Badge
              variant="outline"
              className="border-status-attention text-status-attention"
            >
              {ATTENTION_WORDS[session.attention]}
            </Badge>
          ) : null}
          {session?.finished && newest ? <Badge variant="outline">Finished</Badge> : null}
          <span className="min-w-0 truncate">
            Session at {placeLabel(stages, open.stageId)}
            {open.carriedOn ? ", carried on" : ""}
            {session ? ` · ${session.launch.model}` : ""}
          </span>
        </ListRowTitle>
        {first && session?.conversationNotFound ? (
          <p className="text-muted-foreground text-sm">{NOT_FOUND_WORDS}</p>
        ) : null}
        {why ? <p className="text-muted-foreground text-sm">{why}</p> : null}
        {session && newest && state === "running" ? (
          <ContextFill reading={session.context} />
        ) : null}
      </ItemContent>
      <ItemActions>
        <When at={open.createdAt} />
        {session && newest && canCarryOn(session.ending) ? (
          <CarryOnButton carrying={carrying} />
        ) : null}
        {session && newest && state !== "stopped" ? (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label="Open terminal"
              onClick={() =>
                navigate(
                  { page: "terminal", sessionId: session.id },
                  null,
                  session.ideaId ?? undefined,
                )
              }
            >
              <TerminalSquare />
            </Button>
            <Callout error={stopping.error}>
              <HostButton
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={state === "running" ? "Stop Session" : "Close Session"}
                disabled={stopping.busy}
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
