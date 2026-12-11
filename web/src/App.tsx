import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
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
import { useSpinnerDue } from "./hooks";
import { forgetIdeaDraftsOfMissing } from "./ideaDraft";
import { NO_FLOW_LINE } from "./metro";
import { changePage } from "./pageTransition";
import { navigate, type Route, useRoute } from "./route";
import { forgetSmartTypingOfMissing } from "./smartTyping";

export function App() {
  const { state, host } = useAppState();
  const route = useRoute();
  useForgetGoneSessions(state, route);
  useForgetGoneWorkspaces(state);
  const shown = useShownOnceLoaded(state !== undefined);
  return (
    <HostContext value={host}>
      <HostAnnouncement />
      {state && shown ? (
        <Page state={state} />
      ) : (
        <Loading route={route} lost={host.lost} />
      )}
    </HostContext>
  );
}

/**
 * Whether the page shows yet: from the first state on, which it cross-fades to from the waiting
 * TopBar as one View Transition, the TopBar staying put (ticket 189, design language 1.6 rule 9).
 */
function useShownOnceLoaded(loaded: boolean): boolean {
  const [shown, setShown] = useState(false);
  const started = useRef(false);
  useLayoutEffect(() => {
    if (!loaded || started.current) return;
    started.current = true;
    changePage(() => setShown(true), "load");
  }, [loaded]);
  return shown;
}

/** Each place's name before the state has arrived, where it doesn't come from the state. */
const WAITING_TITLE: Partial<Record<Route["page"], string>> = {
  settings: "Settings",
  design: "Design",
};

/**
 * The first load: the TopBar at once, then a Skeleton in the content's space after a second
 * (design language 3.3). Where the first load fails, the Host notice under the TopBar says so
 * and offers Retry, and the Skeleton goes, as nothing is on its way (ticket 171).
 */
function Loading({ route, lost }: { route: Route; lost: boolean }) {
  const due = useSpinnerDue(!lost);
  return (
    <div className="flex h-full flex-col">
      <TopBar title={WAITING_TITLE[route.page] ?? "k-factory"} />
      <div aria-hidden className="grid gap-3 p-4">
        {due && !lost ? (
          <>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </>
        ) : null}
      </div>
    </div>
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
