import { RotateCcw, SquareTerminal } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { RecoveredConversation } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { type AppState, api } from "../api";
import { conversationEndLabel } from "../ending";
import { FROM_RECOVER } from "../ideaSheetPlace";
import { closeTo, navigate } from "../route";
import { openWithPromptTyped } from "../sessionView";
import type { TranscriptSource } from "../transcriptPages";
import { Callout } from "./Callout";
import { HostButton } from "./HostWait";
import { TopBar } from "./TopBar";

const ReadingView = lazy(() =>
  import("./ReadingView").then(({ ReadingView }) => ({ default: ReadingView })),
);

/**
 * One of an Idea's past conversations, opened from Recover (ticket 267): its Transcript in the
 * Reading view, read only, so the Owner reads it before choosing, and Carry on at its foot, in
 * the thumb's reach, to carry on in it in a new Session at the Idea's Stage. While a Session
 * still runs in it, the foot says so and opens that Session instead, since a Carry on could only
 * fail (ticket 362). Up, like Back, returns to Recover.
 */
export function ConversationPage({
  state,
  workspaceId,
  ideaId,
  conversationId,
}: {
  state: AppState;
  workspaceId: string;
  ideaId: string;
  conversationId: string;
}) {
  const idea = state.ideas.find((each) => each.id === ideaId);
  const source = useMemo<TranscriptSource>(
    () => ({ page: (before) => api.pastTranscript(ideaId, conversationId, before) }),
    [ideaId, conversationId],
  );
  const about = useAbout(ideaId, conversationId);
  const carrying = useAction();
  return (
    <div className="flex h-dvh flex-col">
      <TopBar
        title={idea?.title ?? "Conversation"}
        subtitle={[
          "Past conversation",
          about && (about.stage || "A removed Stage"),
          about?.model,
          about && conversationEndLabel(about.ended),
        ]
          .filter(Boolean)
          .join(" · ")}
        onBack={() =>
          closeTo(
            { page: "workspace", workspaceId, ideaId, pane: "recover" },
            FROM_RECOVER.from,
          )
        }
      />
      <div className="relative min-h-0 flex-1">
        <Suspense fallback={null}>
          <ReadingView source={source} />
        </Suspense>
      </div>
      <footer className="border-t bg-background p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        {about?.ended === null ? (
          <div className="grid gap-2">
            <p className="text-muted-foreground text-sm">
              A Session still runs in this conversation.
            </p>
            <Button
              className="w-full pointer-coarse:h-11"
              onClick={() =>
                navigate({ page: "terminal", sessionId: about.sessionId }, null, ideaId)
              }
            >
              <SquareTerminal /> Open Session
            </Button>
          </div>
        ) : (
          // While the conversation is read, the foot keeps Carry on's place, unpressable.
          <Callout error={carrying.error}>
            <HostButton
              className={cn(
                "w-full pointer-coarse:h-11",
                about === undefined && "invisible",
              )}
              busy={carrying.busy}
              onClick={() =>
                void carrying.run(async () => {
                  const opened = await api.carryOnIn(ideaId, conversationId);
                  openWithPromptTyped(opened.sessionId, ideaId);
                })
              }
            >
              <RotateCcw /> Carry on
            </HostButton>
          </Callout>
        )}
      </footer>
    </div>
  );
}

/**
 * The conversation as Recover lists it, for the page's subtitle and its foot: undefined while
 * it is read, null when it couldn't be.
 */
function useAbout(
  ideaId: string,
  conversationId: string,
): RecoveredConversation | null | undefined {
  const [about, setAbout] = useState<RecoveredConversation | null>();
  useEffect(() => {
    let current = true;
    api.recover(ideaId).then(
      (view) =>
        current &&
        setAbout(
          view.conversations.find((c) => c.conversationId === conversationId) ?? null,
        ),
      // The subtitle names the Idea alone, and Carry on stays offered.
      () => current && setAbout(null),
    );
    return () => {
      current = false;
    };
  }, [ideaId, conversationId]);
  return about;
}
