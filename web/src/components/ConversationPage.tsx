import { RotateCcw } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { RecoveredConversation } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { type AppState, api } from "../api";
import { conversationEndLabel } from "../ending";
import { FROM_RECOVER } from "../ideaSheetPlace";
import { closeTo } from "../route";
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
 * the thumb's reach, to carry on in it in a new Session at the Idea's Stage. Up, like Back,
 * returns to Recover.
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
        <Callout error={carrying.error}>
          <HostButton
            className="w-full pointer-coarse:h-11"
            disabled={carrying.busy}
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
      </footer>
    </div>
  );
}

/** The conversation as Recover lists it, for the page's subtitle; undefined until read. */
function useAbout(
  ideaId: string,
  conversationId: string,
): RecoveredConversation | undefined {
  const [about, setAbout] = useState<RecoveredConversation>();
  useEffect(() => {
    let current = true;
    api.recover(ideaId).then(
      (view) =>
        current &&
        setAbout(view.conversations.find((c) => c.conversationId === conversationId)),
      () => {}, // the subtitle names the Idea alone
    );
    return () => {
      current = false;
    };
  }, [ideaId, conversationId]);
  return about;
}
