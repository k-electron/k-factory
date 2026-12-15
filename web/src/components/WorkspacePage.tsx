import { SlidersHorizontal } from "lucide-react";
import { startTransition, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import type { AppState, Workspace } from "../api";
import { useIsPhone } from "../hooks";
import { addressedIdeaSheet, FROM_BOARD } from "../ideaSheetPlace";
import { useKeepLook, useVisit } from "../lastLook";
import { afterPageChange } from "../pageTransition";
import { closeTo, navigate, replaceRoute, stepWithin } from "../route";
import { useGithubSync } from "../useGithubSync";
import { GithubStatusLine } from "./GithubStatusLine";
import { PageMain } from "./PageMain";
import { type FlowTabPlace, Pipeline } from "./Pipeline";
import { LimitedNotice, PlanMeter, usePlanNow } from "./PlanMeter";
import { offerWaits, SkillsSetupNotice } from "./SkillsSetup";
import { TopBar } from "./TopBar";
import { WorkspaceSettingsSheet } from "./WorkspaceSettingsSheet";

/**
 * One Workspace: its Idea queue and the Pipeline's Stages. On a phone they form a vertical
 * state machine, top to bottom and joined by arrows; on a tablet or desktop the columns sit
 * side by side. A line under the bar says when the board last read the Workspace's Issues, and
 * the bar's notices float over the page: Limited, or else the offer to set up Matt's skills.
 * An Idea's sheet, and its Recover pane, open over the board at their own addresses (ticket 267),
 * which keep the phone's Flow tab under them (ticket 401); so does Workspace settings (ticket 402).
 */
export function WorkspacePage({
  state,
  workspace,
  ideaId,
  pane,
  settings,
  flow,
}: {
  state: AppState;
  workspace: Workspace;
  ideaId?: string;
  pane?: "recover";
  /** Whether Workspace settings is open over the board, from the address (ticket 402). */
  settings?: true;
  /** The line whose tab the address keeps (ticket 401). */
  flow?: string;
}) {
  const phone = useIsPhone();
  // The board is where the Owner looks at this Workspace, so its look clears Home's "Since you
  // last looked" line for it (ticket 350).
  useKeepLook(state, [workspace.id], useVisit());
  const board = { page: "workspace", workspaceId: workspace.id, flow } as const;
  // Arriving at a sheet's address, as by Up from a Session, the sheet arrives with the board, its
  // header alone, and draws its sections once the page has crossed over (tickets 422 and 600,
  // design language §1.6 rule 5).
  const crossedOver = useCrossedOver();
  const sheet = { ...addressedIdeaSheet(board, ideaId, pane), framed: !crossedOver };
  const tab: FlowTabPlace = {
    shown: flow,
    show: (key) => stepWithin({ ...board, flow: key }),
  };
  // An address of an Idea this board doesn't have, as once it is deleted, is the board's.
  const ideaGone =
    ideaId !== undefined &&
    !state.ideas.some((idea) => idea.id === ideaId && idea.workspaceId === workspace.id);
  useEffect(() => {
    if (ideaGone) replaceRoute({ page: "workspace", workspaceId: workspace.id, flow });
  }, [ideaGone, workspace.id, flow]);
  // The offer to set up Matt's skills is the page's lowest notice: Limited outranks it.
  const limited = Boolean(usePlanNow(state.plan).limited);
  // While the offer asks on a board with no Ideas, its Set up is the one default and Add Idea
  // waits as an outline Button (ticket 355, design language 3.4).
  const quietAdd =
    !limited &&
    offerWaits(workspace, state.sessions) &&
    !state.ideas.some((idea) => idea.workspaceId === workspace.id);
  useGithubSync(workspace.id);
  return (
    <div className="flex h-full flex-col">
      <TopBar
        title={workspace.name}
        subtitle={workspace.missing ? `Missing: ${workspace.folder}` : workspace.folder}
        onBack={() => navigate({ page: "home" })}
        notice={
          <>
            <LimitedNotice plan={state.plan} />
            <SkillsSetupNotice
              workspace={workspace}
              sessions={state.sessions}
              outranked={limited}
            />
          </>
        }
        actions={
          <>
            <PlanMeter plan={state.plan} />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Workspace settings"
              onClick={() => navigate({ ...board, settings: true }, FROM_BOARD)}
            >
              <SlidersHorizontal />
            </Button>
          </>
        }
      />
      <GithubStatusLine
        workspace={workspace}
        ideas={state.ideas.filter((idea) => idea.workspaceId === workspace.id)}
        board={board}
      />
      {phone ? (
        <PageMain>
          <Pipeline
            state={state}
            workspace={workspace}
            vertical
            sheet={sheet}
            tab={tab}
            quietAdd={quietAdd}
          />
        </PageMain>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <main className="h-full p-3">
            <Pipeline
              state={state}
              workspace={workspace}
              vertical={false}
              sheet={sheet}
              quietAdd={quietAdd}
            />
          </main>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}
      <WorkspaceSettingsSheet
        state={state}
        workspace={workspace}
        open={settings === true}
        onOpenChange={(open) => open || closeTo(board, FROM_BOARD.from)}
      />
    </div>
  );
}

/**
 * False while the page arrives, true once it has crossed over (`afterPageChange`): drawn in the
 * page change's frames, the board and an open sheet together held a frame for 140 to 255 ms
 * headless (ticket 422).
 */
function useCrossedOver(): boolean {
  const [crossed, setCrossed] = useState(false);
  useEffect(() => afterPageChange(() => startTransition(() => setCrossed(true))), []);
  return crossed;
}
