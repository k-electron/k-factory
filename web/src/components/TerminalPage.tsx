import {
  ArrowDown,
  ArrowLeft as ArrowLeftKey,
  ArrowRight,
  ArrowUp,
  CornerDownLeft,
  SpellCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { type AppState, api } from "../api";
import { useIsPhone } from "../hooks";
import { navigate } from "../route";
import {
  forgetSmartTypingOfMissing,
  setSmartTyping,
  useSmartTypingChoice,
  useSmartTypingOffered,
} from "../smartTyping";
import { connectTerminal, type TerminalConnection } from "../terminalConnection";
import { TopBar } from "./TopBar";

/** The keys a phone keyboard lacks, as escape sequences. */
const EXTRA_KEYS: Array<{ label: React.ReactNode; name: string; data: string }> = [
  { label: "Esc", name: "Escape", data: "\x1b" },
  { label: "Tab", name: "Tab", data: "\t" },
  { label: "⇧Tab", name: "Shift-Tab", data: "\x1b[Z" },
  { label: "^C", name: "Control-C", data: "\x03" },
  { label: <ArrowLeftKey />, name: "Left", data: "\x1b[D" },
  { label: <ArrowUp />, name: "Up", data: "\x1b[A" },
  { label: <ArrowDown />, name: "Down", data: "\x1b[B" },
  { label: <ArrowRight />, name: "Right", data: "\x1b[C" },
  { label: <CornerDownLeft />, name: "Enter", data: "\r" },
];

/** Pressing a key must not take focus from the terminal, or the on-screen keyboard closes. */
const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();

/** The height the page can use: above the on-screen keyboard when it is up. */
function useViewportHeight(): number | undefined {
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setHeight(viewport.height);
    update();
    viewport.addEventListener("resize", update);
    return () => viewport.removeEventListener("resize", update);
  }, []);
  return height;
}

/** A Session's terminal, full screen: the real Claude Code TUI, through tmux. */
export function TerminalPage({
  state,
  sessionId,
}: {
  state: AppState;
  sessionId: string;
}) {
  const phone = useIsPhone();
  const height = useViewportHeight();
  const container = useRef<HTMLDivElement>(null);
  const [ended, setEnded] = useState(false);
  const smartTypingOffered = useSmartTypingOffered();
  const smartTypingChosen = useSmartTypingChoice(sessionId);
  const smartTyping = smartTypingOffered && smartTypingChosen;
  // State, not a ref: the terminal is made afresh when `exited` changes, and Smart typing
  // follows it.
  const [connection, setConnection] = useState<TerminalConnection>();

  const session = state.sessions.find((s) => s.id === sessionId);
  const idea = state.ideas.find((i) => i.id === session?.ideaId);
  const stage = state.stages.find((s) => s.id === session?.stageId);
  const back = () =>
    idea
      ? navigate({ page: "workspace", workspaceId: idea.workspaceId })
      : navigate({ page: "home" });

  // When Claude Code exits, connect again to show the copy of its pane the server keeps:
  // tmux redraws a dead pane badly when the terminal resizes, and its last words could go.
  const exited = session?.state === "exited";
  // biome-ignore lint/correctness/useExhaustiveDependencies: `exited` reconnects on purpose.
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const conn = connectTerminal(element, sessionId, () => setEnded(true));
    setConnection(conn);
    const observer = new ResizeObserver(() => conn.fit());
    observer.observe(element);
    return () => {
      observer.disconnect();
      conn.dispose();
    };
  }, [sessionId, exited]);

  useEffect(() => connection?.smartTyping(smartTyping), [connection, smartTyping]);

  // Smart typing choices of Sessions that have gone are dropped from this Device. The list
  // counts only once it has this Session in it.
  useEffect(() => {
    if (!state.sessions.some((s) => s.id === sessionId)) return;
    forgetSmartTypingOfMissing(new Set(state.sessions.map((s) => s.id)));
  }, [state.sessions, sessionId]);

  return (
    <div className="flex flex-col" style={{ height: height ? `${height}px` : "100dvh" }}>
      <TopBar
        title={idea?.title ?? "Session"}
        subtitle={stage ? `${stage.name} · ${session?.launch.model ?? ""}` : undefined}
        onBack={back}
      />
      {exited && !ended ? (
        <Alert className="m-2 w-auto">
          <AlertTitle>Claude Code has exited</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-2">
            Its last words stay below until you close it.
            <Button
              size="sm"
              variant="outline"
              onClick={() => void api.stopSession(sessionId).then(back)}
            >
              Close
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {ended ? (
        <Alert className="m-2 w-auto">
          <AlertTitle>This Session has ended</AlertTitle>
          <AlertDescription>Open the Idea to continue its conversation.</AlertDescription>
        </Alert>
      ) : null}
      <div className="min-h-0 flex-1 bg-background p-1">
        {/* The terminal scrolls by touch itself (touchScroll.ts), so the page mustn't. */}
        <div ref={container} className="h-full w-full touch-none" />
      </div>
      {phone ? (
        <div className="flex shrink-0 gap-1 overflow-x-auto border-t p-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)]">
          {EXTRA_KEYS.map((key) => (
            <Button
              key={key.name}
              variant="secondary"
              size="sm"
              aria-label={key.name}
              className="min-w-10 flex-1"
              onPointerDown={keepFocus}
              onClick={() => connection?.type(key.data)}
            >
              {key.label}
            </Button>
          ))}
          {smartTypingOffered ? (
            <Toggle
              variant="outline"
              size="sm"
              aria-label="Smart typing"
              pressed={smartTypingChosen}
              className="min-w-10 flex-1 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              onPointerDown={keepFocus}
              onPressedChange={(on) => setSmartTyping(sessionId, on)}
            >
              <SpellCheck />
            </Toggle>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
