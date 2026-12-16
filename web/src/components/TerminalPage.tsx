import {
  BookOpen,
  CircleAlert,
  LifeBuoy,
  RotateCcw,
  Square,
  SquareTerminal,
  X,
} from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { useAction } from "../action";
import { type AppState, api } from "../api";
import { composeDraft, setComposeDraft } from "../composeDraft";
import { endingWords, NOT_FOUND_WORDS, useCarryOn, useCarryOnClosed } from "../ending";
import { useIsPhone, useIsTouch } from "../hooks";
import { ideaFlow, ideaWhere } from "../place";
import {
  isSessionView,
  navigate,
  routePath,
  type SessionView,
  sessionParent,
  upTo,
} from "../route";
import { type SessionNotice, sessionNotice } from "../sessionNotice";
import {
  chooseView,
  ideaOpenedHere,
  onPromptTyped,
  openingView,
  showView,
  workspaceOpenedHere,
} from "../sessionView";
import {
  setSmartTyping,
  useSmartTypingChoice,
  useSmartTypingOffered,
} from "../smartTyping";
import { connectTerminal, type TerminalConnection } from "../terminalConnection";
import { sessionTranscript } from "../transcriptPages";
import { isWorking, turnWords } from "../turn";
import { lineStartedAfter } from "../typedLine";
import { useKeyboardUp } from "../useKeyboardUp";
import { useShortcut } from "../useShortcut";
import { Callout } from "./Callout";
import { ComposeField } from "./ComposeField";
import { SessionMeters } from "./ContextMeter";
import { FlowDot } from "./FlowDot";
import { HostButton, useHostWait } from "./HostWait";
import { LiveDot } from "./LiveDot";
import { WithPipelinePanel } from "./PipelinePanel";
import { LimitedNotice } from "./PlanMeter";
import { usePresence, useSteadyFlag } from "./presence";
import { SessionMore } from "./SessionMore";
import { ExtraKeys, TypingKeys } from "./TerminalKeys";
import { TopBar } from "./TopBar";
import { WaitingNotice } from "./WaitingNotice";

/**
 * How long a dropped connection lasts before Reconnecting… shows, how long it then stays at
 * least, and how long the connection must be back before it goes (ticket 190).
 */
const RECONNECTING = { after: 400, atLeast: 600, offFor: 250 };

// Its Markdown renderer is the size of the rest of the app, so it loads on first use.
/**
 * The Session's own notice is a flat band the page's full width, lying over the top of the
 * Session (Storyboard 11, design language 1.5 "Page notices stay flat"): set in as a box, the
 * terminal showed through at its sides (ticket 190).
 */
const SESSION_NOTICE = "w-full rounded-none border-x-0 border-t-0 bg-background";

const loadReadingView = () => import("./ReadingView");
const ReadingView = lazy(() =>
  loadReadingView().then(({ ReadingView }) => ({ default: ReadingView })),
);

/**
 * A Session's terminal: the real Claude Code TUI, through tmux. Full screen on a phone or a
 * tablet in portrait; on a wide screen, the Workspace's Pipeline sits beside it (#59).
 */
export function TerminalPage({
  state,
  sessionId,
  view: addressedView,
}: {
  state: AppState;
  sessionId: string;
  /** The view the page's address names, if any (ticket 401). */
  view?: SessionView;
}) {
  const phone = useIsPhone();
  // The key rows, and the keyboard they sit above, follow touch, not width: a tablet is
  // touched too (ticket 175).
  const touch = useIsTouch();
  const aboveKeyboard = useKeyboardUp(touch);
  const container = useRef<HTMLDivElement>(null);
  // The Reading view's go-to-latest, which a Send that works calls (ticket 235).
  const goToLatest = useRef<(() => void) | null>(null);
  const transcript = useMemo(() => sessionTranscript(sessionId), [sessionId]);
  const [ended, setEnded] = useState(false);
  const smartTypingOffered = useSmartTypingOffered();
  const smartTypingChosen = useSmartTypingChoice(sessionId);
  const smartTyping = smartTypingOffered && smartTypingChosen;
  // State, not a ref: the terminal is made afresh when `exited` changes, and Smart typing
  // follows it.
  const [connection, setConnection] = useState<TerminalConnection>();
  const [reconnecting, setReconnecting] = useState(false);
  // A drop shorter than 400 ms shows nothing; once shown, the badge is up at least 600 ms.
  const reconnectingBadge = usePresence(
    useSteadyFlag(reconnecting, RECONNECTING) ? true : null,
  );
  // Which view of the Session shows (ticket 141): the one its address names (ticket 401), else
  // the one last chosen on this Device, or the terminal where a Prompt was just typed in
  // (ticket 146). The terminal stays connected under the Reading view, so switching back draws
  // at once.
  const [opened, setOpened] = useState<SessionView>(() => openingView(phone));
  const view = addressedView ?? opened;
  // A Move beside this page that types a Prompt into this same Session shows the terminal.
  useEffect(() => onPromptTyped(() => setOpened("terminal")), []);
  const reading = view === "reading";
  // The Reading view fades in over the terminal and out from it, a cross-fade (ticket 190).
  const readingLayer = usePresence(reading ? true : null);
  // Its code loads with the page, so the first switch has no empty frame (ticket 190).
  useEffect(() => {
    void loadReadingView();
  }, []);
  // The terminal fades in on its first output rather than showing an empty box (ticket 190).
  const [drawn, setDrawn] = useState(false);
  // Whether the Owner typed into the terminal since its last Enter (ticket 144): that line
  // joins the next message the Compose field sends, so the Reading view says so.
  const [lineStarted, setLineStarted] = useState(false);

  const session = state.sessions.find((s) => s.id === sessionId);
  // Opened by a Move, the page names its Idea before the state has the new Session (ticket 189).
  const [openedFor] = useState(ideaOpenedHere);
  // Opened as a Workspace Session, such as Skills setup's, the page knows its Workspace too.
  const [openedIn] = useState(workspaceOpenedHere);
  const idea = state.ideas.find((i) => i.id === (session?.ideaId ?? openedFor));
  // A Workspace Session belongs to its Workspace rather than an Idea (ADR 0031): Skills setup's.
  const workspaceId = idea?.workspaceId ?? session?.workspaceId ?? openedIn;
  const ownWorkspaceId = session ? session.workspaceId : openedIn;
  const ownWorkspace = ownWorkspaceId
    ? state.workspaces.find((w) => w.id === ownWorkspaceId)
    : undefined;
  const workspace = state.workspaces.find((w) => w.id === workspaceId);
  // The Flow its chip's dot shows: none in the Idea queue or Done (ticket 262).
  const flow = idea ? ideaFlow(idea, state.flows) : undefined;
  // Up goes to the Session's parent place, its Idea's sheet over its board (ticket 400), and so
  // does closing it here, in place of the Session's entry (Storyboard 11, step 3).
  const parent = sessionParent({ workspaceId, ideaId: idea?.id });
  const back = () => upTo(parent);

  // When Claude Code exits, connect again to show the copy of its pane the server keeps:
  // tmux redraws a dead pane badly when the terminal resizes, and its last words could go.
  const exited = session?.state === "exited";
  // biome-ignore lint/correctness/useExhaustiveDependencies: `exited` reconnects on purpose.
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const conn = connectTerminal(element, sessionId, {
      onEnded: () => setEnded(true),
      onReconnecting: setReconnecting,
      onTyped: (data) => setLineStarted((started) => lineStartedAfter(started, data)),
      onDrawn: () => setDrawn(true),
    });
    setConnection(conn);
    const observer = new ResizeObserver(() => conn.fit());
    observer.observe(element);
    return () => {
      observer.disconnect();
      conn.dispose();
    };
  }, [sessionId, exited]);

  useEffect(() => connection?.smartTyping(smartTyping), [connection, smartTyping]);

  const typeKey = (data: string) => connection?.type(data);

  // Switching to the Terminal view carries the Compose field's draft into Claude Code's input,
  // unsent, so the Owner finishes it there (ticket 144). A failure keeps the draft and says so
  // at the switch.
  const running = session?.state === "running";
  // While Waiting, Claude Code shows a dialog, not its input, so the draft stays in the field
  // rather than going into the dialog (ticket 145).
  const waiting = session?.attention === "waiting";
  const carryingDraft = useAction();
  const hostLost = useHostWait().waits;
  const switchView = (next: SessionView) => {
    showView(sessionId, next);
    carryingDraft.clear();
    const draft = composeDraft(sessionId);
    // While the Host can't be reached the draft stays in the field (ticket 215).
    if (next !== "terminal" || !running || waiting || hostLost || draft.trim() === "")
      return;
    void carryingDraft
      .run(() => api.carryDraft(sessionId, draft))
      .then((carried) => {
        if (!carried) return;
        // Unless it was changed meanwhile, the draft is in the terminal now.
        if (composeDraft(sessionId) === draft) setComposeDraft(sessionId, "");
        setLineStarted(true);
      });
  };

  const ending = session?.ending ?? null;
  // Its page takes this one's place, so Back never returns to the ended Session (ticket 405).
  const carrying = useCarryOn(sessionId, { inPlace: true, ideaId: idea?.id });
  // Once closed, as from another Device, it carries on in its conversation (ticket 263).
  const carryingClosed = useCarryOnClosed(idea?.id, sessionId);
  // A failed Close keeps the Owner in the terminal and says why (ticket 170).
  const closing = useAction();
  // Closed from this page, its terminal ends as the page leaves: the ended notice is for a Close
  // from elsewhere, so it doesn't flash in and push the page down on the way out (ticket 263).
  const [closedHere, setClosedHere] = useState(false);
  const stopHere = async () => {
    setClosedHere(true);
    try {
      await api.stopSession(sessionId);
    } catch (error) {
      setClosedHere(false);
      throw error;
    }
  };
  // Said until dismissed on this page; the Idea's History keeps it (ticket 150).
  const [lostSeen, setLostSeen] = useState(false);
  // Carried on from here, the page keeps the notice it showed until the new Session's page takes
  // its place: the old Session closes meanwhile, and its notice going would move the page up on
  // the way out (ticket 427, design language 1.6 rule 3). A Carry on that fails lets it go.
  const [heldNotice, setHeldNotice] = useState<SessionNotice | null>();
  const carryOnHere = async () => {
    setHeldNotice(notice);
    if (!(await carrying.carryOn())) setHeldNotice(undefined);
  };
  const carryOnButton = (
    <Callout error={carrying.error}>
      <HostButton
        className="pointer-coarse:h-11"
        onClick={() => void carryOnHere()}
        busy={carrying.busy}
      >
        <RotateCcw /> Carry on
      </HostButton>
    </Callout>
  );
  // Close Session beside Carry on where the Session exited or stopped (ticket 263): outline,
  // since Carry on is the notice's default, and it lands where Up goes.
  const closeButton = (
    <Callout error={closing.error}>
      <HostButton
        variant="outline"
        className="pointer-coarse:h-11"
        busy={closing.busy}
        onClick={async () => {
          if (await closing.run(stopHere)) back();
        }}
      >
        Close Session
      </HostButton>
    </Callout>
  );

  // One notice at a time, the most urgent first (ticket 174, design language 3.2).
  const shownNotice = sessionNotice({
    stopped: ending?.kind === "stopped",
    exited: exited && !ended,
    ended: ended && !closedHere,
    conversationLost: !!session?.conversationNotFound && !lostSeen,
    // The Waiting notice lies over the Reading view only; the terminal shows the question itself.
    waitingInReading: reading && waiting,
  });
  const notice = heldNotice === undefined ? shownNotice : heldNotice;

  const terminal = (
    <div
      // With the keyboard up the page fits what is visible above it, wherever iOS has
      // scrolled to, so the cursor line stays in sight.
      className={cn("flex flex-col", aboveKeyboard ? "fixed inset-x-0" : "h-dvh")}
      style={aboveKeyboard}
    >
      {aboveKeyboard ? null : (
        <TopBar
          title={idea?.title ?? (ownWorkspace ? "Skills setup" : "Session")}
          // The Idea sheet header's words, so the thread reads the same (ticket 262); the model
          // is in the context meter's Popover.
          subtitle={
            idea && workspace
              ? [
                  ideaWhere(state.stages, idea, workspace.name),
                  session?.finished && "Finished",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : ownWorkspace?.name
          }
          turn={turnWords(session)}
          onBack={back}
          idea={idea?.id}
          // The Idea's chip face, as it lands from the chip (Storyboard 2): its Flow's dot,
          // its title, then its marks.
          lead={flow ? <FlowDot color={flow.color} /> : undefined}
          attention={session?.attention}
          mark={
            running || session?.finished ? (
              <LiveDot
                finished={!!session?.finished}
                attention={session?.attention}
                working={session?.turn === "working"}
              />
            ) : undefined
          }
          // The light along the hairline means Working, as the Live dot's ripple does: it goes
          // as the turn is handed back, or the Session waits, rings, is Finished, exits or is
          // stopped (tickets 244 and 354).
          live={isWorking(session)}
          // One notice at a time (design language 3.2): every notice of the Session's own
          // outranks Limited, since Limited goes by itself.
          notice={notice ? undefined : <LimitedNotice plan={state.plan} />}
          actions={
            <>
              <SessionMeters
                reading={session?.context ?? null}
                plan={state.plan}
                model={session?.launch.model}
                phone={phone}
              />
              {workspaceId ? (
                <SessionMore
                  workspaces={state.workspaces}
                  workspaceId={workspaceId}
                  stop={stopHere}
                  ideaId={idea?.id}
                  onClosed={back}
                />
              ) : null}
            </>
          }
        />
      )}
      {/* The terminal and its key row keep one size in both views: the Reading view covers
          them together, the key row laid out under it, so a switch never resizes the Session
          (ticket 262, settled with ticket 190). */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div className="relative min-h-0 flex-1 bg-background p-1">
          {/* The terminal scrolls by touch itself (touchScroll.ts), so the page mustn't. While
              the Reading view covers it, it takes no keys and no taps (inert). */}
          <div
            ref={container}
            data-drawn={drawn || undefined}
            className="h-full w-full touch-none opacity-0 transition-opacity duration-(--motion-open-duration) ease-(--motion-open-easing) data-drawn:opacity-100"
            inert={reading}
          />
        </div>
        {!touch ? null : (
          <div inert={reading} className={cn("shrink-0", reading && "invisible")}>
            {aboveKeyboard && !reading ? (
              <TypingKeys
                onKey={typeKey}
                onPaste={(text) => connection?.paste(text)}
                onCloseKeyboard={() => connection?.blur()}
              />
            ) : (
              <ExtraKeys
                onKey={typeKey}
                smartTyping={
                  smartTypingOffered
                    ? {
                        on: smartTypingChosen,
                        set: (on) => setSmartTyping(sessionId, on),
                      }
                    : undefined
                }
              />
            )}
          </div>
        )}
        {readingLayer.shown ? (
          <div
            data-state={readingLayer.leaving ? "closed" : "open"}
            inert={readingLayer.leaving}
            className="absolute inset-0 flex flex-col bg-background data-[state=closed]:pointer-events-none data-[state=closed]:animate-[motion-fade-out_var(--motion-close-duration)_var(--motion-close-easing)_forwards] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-(--motion-open-duration) data-[state=open]:ease-(--motion-open-easing)"
          >
            <div className="relative min-h-0 flex-1">
              <Suspense fallback={null}>
                <ReadingView source={transcript} latest={goToLatest} />
              </Suspense>
              <WaitingNotice
                waiting={notice === "waiting"}
                onAnswer={() => switchView("terminal")}
              />
            </div>
            <ComposeField
              sessionId={sessionId}
              off={!running}
              waiting={waiting}
              lineStarted={lineStarted}
              promptTyped={!!session?.promptTyped}
              onSent={() => {
                setLineStarted(false);
                // The Owner's message lands in view as the Transcript records it (ticket 235).
                goToLatest.current?.();
              }}
            />
          </div>
        ) : null}
        {/* The Session's own notice lies over the top of the terminal and the Reading view,
            sliding in as it arrives, so the page never moves and the Session keeps its size
            (ticket 190, design language 1.6 rule 3). */}
        <div
          data-slot="session-notice"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 *:pointer-events-auto *:animate-in *:fade-in-0 *:slide-in-from-top-2 *:duration-(--motion-open-duration) *:ease-(--motion-open-easing)"
        >
          {notice === "conversation-lost" ? (
            <Alert className={cn(SESSION_NOTICE, "pr-14 pointer-coarse:pr-16")}>
              <CircleAlert />
              <AlertTitle>A new conversation</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-2">
                {NOT_FOUND_WORDS}
                {/* What the lost conversation left can still be rescued (ticket 263). */}
                {idea && workspaceId ? (
                  <Button
                    variant="outline"
                    className="pointer-coarse:h-11"
                    onClick={() =>
                      navigate({
                        page: "workspace",
                        workspaceId,
                        ideaId: idea.id,
                        pane: "recover",
                      })
                    }
                  >
                    <LifeBuoy /> Recover
                  </Button>
                ) : null}
              </AlertDescription>
              {/* The one dismiss control (design language 3.2): an X at the target size. */}
              <Button
                size="icon"
                variant="ghost"
                className="absolute top-1 right-1 size-9 pointer-coarse:size-11"
                aria-label="Dismiss"
                onClick={() => setLostSeen(true)}
              >
                <X />
              </Button>
            </Alert>
          ) : null}
          {notice === "exited" ? (
            <Alert className={SESSION_NOTICE}>
              <RotateCcw />
              <AlertTitle>Claude Code has exited</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-2">
                {ending ? endingWords(ending) : null} Its last words stay below until you
                close it.
                {carryOnButton}
                {closeButton}
              </AlertDescription>
            </Alert>
          ) : null}
          {notice === "stopped" ? (
            <Alert className={SESSION_NOTICE}>
              <RotateCcw />
              <AlertTitle>This Session stopped</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-2">
                {ending ? endingWords(ending) : null}
                {carryOnButton}
                {closeButton}
              </AlertDescription>
            </Alert>
          ) : notice === "ended" ? (
            <Alert className={SESSION_NOTICE}>
              <Square />
              <AlertTitle>This Session was closed</AlertTitle>
              {ownWorkspace ? (
                <AlertDescription>
                  Its Workspace can start Skills setup again.
                </AlertDescription>
              ) : (
                // Its way on, here rather than on the Idea's sheet (ticket 263), and the way to its
                // Idea, which Up also takes (ticket 184).
                <AlertDescription className="flex flex-wrap items-center gap-2">
                  <span>
                    Carry on continues its conversation in a new Session, or open{" "}
                    <a
                      href={routePath(parent)}
                      onClick={(event) => {
                        if (
                          event.metaKey ||
                          event.ctrlKey ||
                          event.shiftKey ||
                          event.altKey
                        )
                          return;
                        event.preventDefault();
                        back();
                      }}
                      className="font-medium text-foreground underline underline-offset-4"
                    >
                      its Idea
                    </a>
                    .
                  </span>
                  <Callout error={carryingClosed.error}>
                    <HostButton
                      className="pointer-coarse:h-11"
                      onClick={() => void carryingClosed.carryOn()}
                      busy={carryingClosed.busy}
                    >
                      <RotateCcw /> Carry on
                    </HostButton>
                  </Callout>
                </AlertDescription>
              )}
            </Alert>
          ) : null}
        </div>
        {reconnectingBadge.shown ? (
          // Top-left, clear of the typing keys; what is typed meanwhile is kept (#51). It fades
          // in once the drop has lasted 400 ms and stays at least 600 ms (ticket 190).
          <Badge
            role="status"
            variant="secondary"
            data-state={reconnectingBadge.leaving ? "closed" : "open"}
            className="absolute top-2 left-2 data-[state=closed]:animate-[motion-fade-out_var(--motion-close-duration)_var(--motion-close-easing)_forwards] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-(--motion-open-duration) data-[state=open]:ease-(--motion-open-easing)"
          >
            <Spinner />
            Reconnecting…
          </Badge>
        ) : null}
      </div>
      {/* The foot band: the view switch, in words, where the thumb rests, the same in both
          views and never moved by a switch (ticket 262). With the keyboard up it goes, as the
          TopBar does. */}
      {aboveKeyboard ? null : (
        <ViewSwitch
          view={view}
          onChange={(next) => {
            chooseView(next);
            switchView(next);
          }}
          error={carryingDraft.error}
        />
      )}
    </div>
  );

  return (
    <WithPipelinePanel state={state} workspaceId={workspaceId} currentIdeaId={idea?.id}>
      {terminal}
    </WithPipelinePanel>
  );
}

/**
 * The switch between a Session's Reading view and its terminal (ticket 141), in the foot band of
 * both views (ticket 262): Reading and Terminal in words with their icons, full width, at the
 * target size, where the thumb rests; V on a fine pointer's keyboard. `error` says why the Compose field's draft didn't go into
 * the terminal on the last switch (ticket 144).
 */
function ViewSwitch({
  view,
  onChange,
  error,
}: {
  view: SessionView;
  onChange: (view: SessionView) => void;
  error: string | undefined;
}) {
  // V switches to the other view on a fine pointer's keyboard (ticket 186).
  const viewKey = useShortcut("view", () =>
    onChange(view === "reading" ? "terminal" : "reading"),
  );
  return (
    <div
      data-slot="view-band"
      className="shrink-0 border-t bg-shade-band px-2 pt-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)]"
    >
      <Callout error={error}>
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label="View"
          className="w-full"
          value={view}
          // Radix sends "" when the chosen item is pressed again: the view stays.
          onValueChange={(value) => isSessionView(value) && onChange(value)}
        >
          <ToggleGroupItem
            value="reading"
            aria-keyshortcuts={viewKey}
            className="h-9 flex-1 pointer-coarse:h-11"
          >
            <BookOpen /> Reading
          </ToggleGroupItem>
          <ToggleGroupItem
            value="terminal"
            aria-keyshortcuts={viewKey}
            className="h-9 flex-1 pointer-coarse:h-11"
          >
            <SquareTerminal /> Terminal
          </ToggleGroupItem>
        </ToggleGroup>
      </Callout>
    </div>
  );
}
