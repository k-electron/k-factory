import { useEffect, useRef } from "react";
import { Spinner } from "@/components/ui/spinner";
import { type AppState, useAppState } from "./api";
import { ConversationPage } from "./components/ConversationPage";
import { DesignPage } from "./components/DesignPage";
import { HomePage } from "./components/HomePage";
import { HostAnnouncement } from "./components/HostNotice";
import { HostContext } from "./components/hostContext";
import { SettingsPage } from "./components/SettingsPage";
import { TerminalPage } from "./components/TerminalPage";
import { TopBar } from "./components/TopBar";
import { WorkspacePage } from "./components/WorkspacePage";
import { forgetComposeDraftsOfMissing } from "./composeDraft";
import { forgetDoneOpenOfMissing } from "./doneOpen";
import { forgetHeldEditsOfMissing, saveHeldEdits } from "./heldEdits";
import { forgetIdeaDraftsOfMissing } from "./ideaDraft";
import { NO_FLOW_LINE } from "./metro";
import { navigate, type Route, useRoute } from "./route";
import { forgetSmartTypingOfMissing } from "./smartTyping";

/** A page fading in at `open` (design language 1.6, rule 9). */
const FADE_IN =
  "h-full animate-in fade-in-0 duration-(--motion-open-duration) ease-(--motion-open-easing)";

export function App() {
  const { state, host } = useAppState();
  const route = useRoute();
  useForgetGoneSessions(state, route);
  useForgetGoneWorkspaces(state);
  useSaveHeldEdits(state, host.lost);
  // Once the first load has failed, what replaces it fades in rather than cutting (ticket 171).
  const failedFirst = useRef(false);
  if (!state && host.lost) failedFirst.current = true;
  return (
    <HostContext value={host}>
      <HostAnnouncement />
      {state ? (
        // A wrapper only for the fade; otherwise it lays nothing out.
        <div className={failedFirst.current ? FADE_IN : "contents"}>
          <Page state={state} />
        </div>
      ) : host.lost ? (
        // The first load failed: the Host notice says so and offers Retry (design language 3.3).
        <div className={`flex flex-col ${FADE_IN}`}>
          <TopBar title="k-factory" />
        </div>
      ) : (
        <div className="flex h-full items-center justify-center">
          <Spinner className="size-6" />
        </div>
      )}
    </HostContext>
  );
}

function Page({ state }: { state: AppState }) {
  const route = useRoute();
  switch (route.page) {
    case "settings":
      return <SettingsPage state={state} stageId={route.stageId} />;
    case "design":
      return <DesignPage />;
    case "terminal":
      // Keyed, so another Session's page (as after Carry on) starts with none of this one's state.
      return (
        <TerminalPage key={route.sessionId} state={state} sessionId={route.sessionId} />
      );
    case "workspace": {
      const workspace = state.workspaces.find((w) => w.id === route.workspaceId);
      if (!workspace) {
        navigate({ page: "home" });
        return null;
      }
      return (
        <WorkspacePage
          state={state}
          workspace={workspace}
          ideaId={route.ideaId}
          pane={route.pane}
        />
      );
    }
    case "conversation":
      return (
        <ConversationPage
          state={state}
          workspaceId={route.workspaceId}
          ideaId={route.ideaId}
          conversationId={route.conversationId}
        />
      );
    default:
      return <HomePage state={state} />;
  }
}

/**
 * Drops what this Device keeps for Sessions that have gone, their drafts and Smart typing
 * choices, whatever page is open (design language 3.9). The Session whose page is open counts
 * as present, so a state read just before it opened can't take its draft.
 */
function useForgetGoneSessions(state: AppState | undefined, route: Route): void {
  const sessions = state?.sessions;
  const open = route.page === "terminal" ? route.sessionId : undefined;
  useEffect(() => {
    if (!sessions) return;
    const present = new Set(sessions.map((s) => s.id));
    if (open) present.add(open);
    forgetComposeDraftsOfMissing(present);
    forgetSmartTypingOfMissing(present);
  }, [sessions, open]);
}

/**
 * Drops what this Device keeps for Workspaces and Flows that have gone, their Idea drafts and
 * open Done stops, whatever page is open (design language 3.9, ticket 185).
 */
function useForgetGoneWorkspaces(state: AppState | undefined): void {
  const workspaces = state?.workspaces;
  const flows = state?.flows;
  useEffect(() => {
    if (!workspaces || !flows) return;
    const present = new Set(workspaces.map((w) => w.id));
    forgetIdeaDraftsOfMissing(present);
    forgetDoneOpenOfMissing(present, new Set([...flows.map((f) => f.id), NO_FLOW_LINE]));
  }, [workspaces, flows]);
}

/**
 * Saves the edits held while the Host couldn't be reached, once it answers and the state has
 * loaded, whatever page is open (ticket 226), and drops those whose Idea, Workspace, Stage,
 * Route or Flow has gone.
 */
function useSaveHeldEdits(state: AppState | undefined, lost: boolean): void {
  useEffect(() => {
    if (state) forgetHeldEditsOfMissing(state);
  }, [state]);
  const loaded = state !== undefined;
  useEffect(() => {
    if (loaded && !lost) void saveHeldEdits();
  }, [loaded, lost]);
}
