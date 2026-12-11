import { Settings2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import type { AppState, Workspace } from "../api";
import { useIsPhone } from "../hooks";
import { navigate } from "../route";
import { useGithubSync } from "../useGithubSync";
import { GithubStatusLine } from "./GithubStatusLine";
import { Pipeline } from "./Pipeline";
import { LimitedNotice, PlanMeter, usePlanNow } from "./PlanMeter";
import { SkillsSetupNotice } from "./SkillsSetup";
import { TopBar } from "./TopBar";
import { WorkspaceSettingsSheet } from "./WorkspaceSettingsSheet";

/**
 * One Workspace: its Idea queue and the Pipeline's Stages. On a phone they form a vertical
 * state machine, top to bottom and joined by arrows; on a tablet or desktop the columns sit
 * side by side. A line under the bar says when the board last read the Workspace's Issues, and
 * the bar's notices float over the page: Limited, or else the offer to set up Matt's skills.
 */
export function WorkspacePage({
  state,
  workspace,
}: {
  state: AppState;
  workspace: Workspace;
}) {
  const phone = useIsPhone();
  const [settingsOpen, setSettingsOpen] = useState(false);
  // The offer to set up Matt's skills is the page's lowest notice: Limited outranks it.
  const limited = Boolean(usePlanNow(state.plan).limited);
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
            <SkillsSetupNotice workspace={workspace} outranked={limited} />
          </>
        }
        actions={
          <>
            <PlanMeter plan={state.plan} />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Workspace settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings2 />
            </Button>
          </>
        }
      />
      <GithubStatusLine workspace={workspace} />
      {phone ? (
        <main className="flex-1 overflow-y-auto p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <Pipeline state={state} workspace={workspace} vertical />
        </main>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <main className="h-full p-3">
            <Pipeline state={state} workspace={workspace} vertical={false} />
          </main>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}
      <WorkspaceSettingsSheet
        state={state}
        workspace={workspace}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
    </div>
  );
}
