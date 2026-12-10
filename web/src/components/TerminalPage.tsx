import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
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
import { useKeyboardUp } from "../useKeyboardUp";
import { WithPipelinePanel } from "./PipelinePanel";
import { ExtraKeys, TypingKeys } from "./TerminalKeys";
import { TopBar } from "./TopBar";

/**
 * A Session's terminal: the real Claude Code TUI, through tmux. Full screen on a phone or a
 * tablet in portrait; on a wide screen, the Workspace's Pipeline sits beside it (#59).
 */
export function TerminalPage({
  state,
  sessionId,
}: {
  state: AppState;
  sessionId: string;
}) {
  const phone = useIsPhone();
  const aboveKeyboard = useKeyboardUp(phone);
  const container = useRef<HTMLDivElement>(null);
  const [ended, setEnded] = useState(false);
  const smartTypingOffered = useSmartTypingOffered();
  const smartTypingChosen = useSmartTypingChoice(sessionId);
  const smartTyping = smartTypingOffered && smartTypingChosen;
  // State, not a ref: the terminal is made afresh when `exited` changes, and Smart typing
  // follows it.
  const [connection, setConnection] = useState<TerminalConnection>();
  const [reconnecting, setReconnecting] = useState(false);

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
    const conn = connectTerminal(element, sessionId, {
      onEnded: () => setEnded(true),
      onReconnecting: setReconnecting,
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

  // Smart typing choices of Sessions that have gone are dropped from this Device. The list
  // counts only once it has this Session in it.
  useEffect(() => {
    if (!state.sessions.some((s) => s.id === sessionId)) return;
    forgetSmartTypingOfMissing(new Set(state.sessions.map((s) => s.id)));
  }, [state.sessions, sessionId]);

  const typeKey = (data: string) => connection?.type(data);

  const terminal = (
    <div
      // With the keyboard up the page fits what is visible above it, wherever iOS has
      // scrolled to, so the cursor line stays in sight.
      className={cn("flex flex-col", aboveKeyboard ? "fixed inset-x-0" : "h-dvh")}
      style={aboveKeyboard}
    >
      {aboveKeyboard ? null : (
        <TopBar
          title={idea?.title ?? "Session"}
          subtitle={
            stage
              ? [stage.name, session?.launch.model, session?.finished && "Finished"]
                  .filter(Boolean)
                  .join(" · ")
              : undefined
          }
          onBack={back}
        />
      )}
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
      <div className="relative min-h-0 flex-1 bg-background p-1">
        {/* The terminal scrolls by touch itself (touchScroll.ts), so the page mustn't. */}
        <div ref={container} className="h-full w-full touch-none" />
        {reconnecting ? (
          // Top-left, clear of the typing keys; what is typed meanwhile is kept (#51).
          <Badge role="status" variant="secondary" className="absolute top-2 left-2">
            <Spinner />
            Reconnecting…
          </Badge>
        ) : null}
      </div>
      {!phone ? null : aboveKeyboard ? (
        <TypingKeys onKey={typeKey} onPaste={(text) => connection?.paste(text)} />
      ) : (
        <ExtraKeys
          onKey={typeKey}
          smartTyping={
            smartTypingOffered
              ? { on: smartTypingChosen, set: (on) => setSmartTyping(sessionId, on) }
              : undefined
          }
        />
      )}
    </div>
  );

  return (
    <WithPipelinePanel state={state} idea={idea}>
      {terminal}
    </WithPipelinePanel>
  );
}
