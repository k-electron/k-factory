import { useEffect } from "react";
import { Spinner } from "@/components/ui/spinner";
import { type AppState, useAppState } from "./api";
import { DesignPage } from "./components/DesignPage";
import { HomePage } from "./components/HomePage";
import { SettingsPage } from "./components/SettingsPage";
import { TerminalPage } from "./components/TerminalPage";
import { WorkspacePage } from "./components/WorkspacePage";
import { forgetComposeDraftsOfMissing } from "./composeDraft";
import { navigate, type Route, useRoute } from "./route";
import { forgetSmartTypingOfMissing } from "./smartTyping";

export function App() {
  const { state } = useAppState();
  const route = useRoute();
  useForgetGoneSessions(state, route);

  if (!state) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="size-6" />
      </div>
    );
  }
  switch (route.page) {
    case "settings":
      return <SettingsPage state={state} />;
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
      return <WorkspacePage state={state} workspace={workspace} />;
    }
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
