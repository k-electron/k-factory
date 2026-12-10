import { Settings2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import type { AppState, Workspace } from "../api";
import { useIsPhone } from "../hooks";
import { navigate } from "../route";
import { Pipeline } from "./Pipeline";
import { DrawnGraphPrototype } from "./prototype/DrawnGraph";
import { useVariant } from "./prototype/PrototypeSwitcher";
import { TopBar } from "./TopBar";
import { WorkspaceSettingsSheet } from "./WorkspaceSettingsSheet";

/**
 * One Workspace: its Idea queue and the Pipeline's Stages. On a phone they form a vertical
 * state machine, top to bottom and joined by arrows; on a tablet or desktop the columns sit
 * side by side.
 */
export function WorkspacePage({
  state,
  workspace,
}: {
  state: AppState;
  workspace: Workspace;
}) {
  const phone = useIsPhone();
  const variant = useVariant();
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <div className="flex h-full flex-col">
      <TopBar
        title={workspace.name}
        subtitle={workspace.missing ? `Missing: ${workspace.folder}` : workspace.folder}
        onBack={() => navigate({ page: "home" })}
        actions={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Workspace settings"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings2 />
          </Button>
        }
      />
      {phone ? (
        <main className="flex-1 overflow-y-auto p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          {variant ? (
            <DrawnGraphPrototype
              state={state}
              workspace={workspace}
              variant={variant}
              place="page"
            />
          ) : (
            <Pipeline state={state} workspace={workspace} vertical />
          )}
        </main>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <main className="h-full p-3">
            {variant ? (
              <DrawnGraphPrototype
                state={state}
                workspace={workspace}
                variant={variant}
                place="page"
              />
            ) : (
              <Pipeline state={state} workspace={workspace} vertical={false} />
            )}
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
