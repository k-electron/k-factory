import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { type AppState, useAppState } from "./api";
import { needsYouRows, useAnswer } from "./attention";
import { ConversationPage } from "./components/ConversationPage";
import { DesignPage } from "./components/DesignPage";
import { HomePage } from "./components/HomePage";
import { HostAnnouncement } from "./components/HostNotice";
import { HostContext } from "./components/hostContext";
import { PageMain } from "./components/PageMain";
import { SettingsPage } from "./components/SettingsPage";
import { TerminalPage } from "./components/TerminalPage";
import { TopBar } from "./components/TopBar";
import { WorkspacePage } from "./components/WorkspacePage";
import { forgetComposeDraftsOfMissing } from "./composeDraft";
import { forgetDecisionDraftsOfMissing } from "./decisionDraft";
import { forgetDoneOpenOfMissing } from "./doneOpen";
import { forgetEmptyFlowsOpenOfMissing } from "./emptyFlowsOpen";
import { forgetHeldEditsOfMissing, saveHeldEdits } from "./heldEdits";
import { useSpinnerDue } from "./hooks";
import { forgetIdeaDraftsOfMissing } from "./ideaDraft";
import { forgetLooksOfMissing } from "./lastLook";
import { NO_FLOW_LINE } from "./metro";
import { pageTitle } from "./pageTitle";
import { forgetQueueOpenOfMissing } from "./queueFold";
import { homeInPlaceOf, type Route, upTo, useRoute } from "./route";
import { nextNeedingYou } from "./shortcuts";
import { forgetSmartTypingOfMissing } from "./smartTyping";
import { useShortcut } from "./useShortcut";

export function App() {
  const { state, host } = useAppState();
  const route = useRoute();
  useForgetGoneSessions(state, route);
  useForgetGoneWorkspaces(state);
  useForgetGoneIdeas(state);
  useSaveHeldEdits(state, host.lost);
  useNextShortcut(state, route);
  // One title for every place, counting what needs the Owner (ticket 453).
  const title = pageTitle(route, state);
  useEffect(() => {
    document.title = title;
  }, [title]);
  // The first load's waiting TopBar lies over the page until it has faded away (ticket 189).
  const [waiting, setWaiting] = useState(true);
  return (
    <HostContext value={host}>
      <HostAnnouncement />
      {state ? <Page state={state} /> : null}
      {waiting ? (
        <Loading
          route={route}
          lost={host.lost}
          loaded={state !== undefined}
          onGone={() => setWaiting(false)}
        />
      ) : null}
    </HostContext>
  );
}

/** Each place's name before the state has arrived, where it doesn't come from the state. */
const WAITING_TITLE: Partial<Record<Route["page"], string>> = {
  settings: "Settings",
  design: "Design",
};

/**
 * The first load: the TopBar at once, then a Skeleton in the content's space after a second
 * (design language 3.3). Once `loaded`, it fades away over the page, which is already laid out
 * and takes taps beneath it, so the page cross-fades in with its TopBar staying put (ticket 189,
 * design language 1.6 rule 9). Where the first load fails, the Host notice under the TopBar says
 * so and offers Retry, and the Skeleton goes, as nothing is on its way (ticket 171).
 */
function Loading({
  route,
  lost,
  loaded,
  onGone,
}: {
  route: Route;
  lost: boolean;
  loaded: boolean;
  onGone: () => void;
}) {
  const due = useSpinnerDue(!lost && !loaded);
  return (
    <div
      aria-hidden={loaded || undefined}
      inert={loaded}
      className={cn(
        "fixed inset-0 z-50 flex flex-col bg-background",
        loaded && "motion-fade-away pointer-events-none",
      )}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onGone();
      }}
    >
      <TopBar title={WAITING_TITLE[route.page] ?? "k-factory"} />
      <div className="grid gap-3 p-4">
        {due ? (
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

/**
 * A Workspace's address the state no longer has, as once it is deleted here or on another
 * Device: Home takes the place of its entries, so Back never reaches it (ticket 436).
 */
function GoneWorkspace({ workspaceId }: { workspaceId: string }) {
  useEffect(() => homeInPlaceOf(`/w/${workspaceId}`), [workspaceId]);
  return null;
}

/**
 * An address naming a Workspace this page never had, as an old link opens: it says so, with a
 * way Home, rather than leaving the Owner somewhere they didn't ask for (ticket 184).
 */
function UnknownWorkspace() {
  const home = () => upTo({ page: "home" });
  return (
    <>
      <TopBar title="No Workspace here" onBack={home} />
      <PageMain>
        <Empty>
          <EmptyHeader>
            <EmptyTitle>There's no Workspace at this address</EmptyTitle>
            <EmptyDescription>
              The Host has no Workspace by that name. It may have been deleted.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button className="pointer-coarse:h-11" onClick={home}>
              Go Home
            </Button>
          </EmptyContent>
        </Empty>
      </PageMain>
    </>
  );
}

function Page({ state }: { state: AppState }) {
  const route = useRoute();
  // Every Workspace this page has had, so one that goes is told from one it never had.
  const seen = useRef(new Set<string>());
  for (const workspace of state.workspaces) seen.current.add(workspace.id);
  switch (route.page) {
    case "settings":
      return <SettingsPage state={state} stageId={route.stageId} tab={route.tab} />;
    case "design":
      return <DesignPage />;
    case "terminal":
      // Keyed, so another Session's page (as after Carry on) starts with none of this one's state.
      return (
        <TerminalPage
          key={route.sessionId}
          state={state}
          sessionId={route.sessionId}
          view={route.view}
        />
      );
    case "workspace": {
      const workspace = state.workspaces.find((w) => w.id === route.workspaceId);
      if (!workspace)
        return seen.current.has(route.workspaceId) ? (
          <GoneWorkspace workspaceId={route.workspaceId} />
        ) : (
          <UnknownWorkspace />
        );
      return (
        <WorkspacePage
          state={state}
          workspace={workspace}
          ideaId={route.ideaId}
          pane={route.pane}
          settings={route.settings}
          flow={route.flow}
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
 * Drops what this Device keeps for Workspaces and Flows that have gone, their Idea drafts, open
 * Done stops, open empty Flows, open Idea queues and last looks, whatever page is open (design
 * language 3.9, tickets 185, 350, 500 and 518).
 */
function useForgetGoneWorkspaces(state: AppState | undefined): void {
  const workspaces = state?.workspaces;
  const flows = state?.flows;
  useEffect(() => {
    if (!workspaces || !flows) return;
    const present = new Set(workspaces.map((w) => w.id));
    forgetIdeaDraftsOfMissing(present);
    forgetDoneOpenOfMissing(present, new Set([...flows.map((f) => f.id), NO_FLOW_LINE]));
    forgetLooksOfMissing(present);
    forgetEmptyFlowsOpenOfMissing(present);
    forgetQueueOpenOfMissing(present);
  }, [workspaces, flows]);
}

/** Drops the decision drafts of Ideas that have gone, whatever page is open (ticket 255). */
function useForgetGoneIdeas(state: AppState | undefined): void {
  const ideas = state?.ideas;
  useEffect(() => {
    if (ideas) forgetDecisionDraftsOfMissing(new Set(ideas.map((idea) => idea.id)));
  }, [ideas]);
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

/**
 * N opens the next Session that needs the Owner on a fine pointer's keyboard (ticket 186): Home's
 * first Needs you row, or from a Session in that list the one after it, going round. Its visible
 * way is Home's list.
 */
function useNextShortcut(state: AppState | undefined, route: Route): void {
  const answer = useAnswer();
  const current = route.page === "terminal" ? route.sessionId : undefined;
  const next = state ? nextNeedingYou(needsYouRows(state), current) : undefined;
  useShortcut("next", next ? () => answer(next.session, next.idea?.id) : undefined);
}
