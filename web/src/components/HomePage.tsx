import { FolderGit2, Plus, Settings2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { AppState } from "../api";
import { navigate } from "../route";
import { NewWorkspaceDialog } from "./NewWorkspaceDialog";
import { TopBar } from "./TopBar";

export function HomePage({ state }: { state: AppState }) {
  const [creating, setCreating] = useState(false);
  const openWorkspace = (workspaceId: string) =>
    navigate({ page: "workspace", workspaceId });

  return (
    <div className="flex h-full flex-col">
      <TopBar
        title="k-factory"
        subtitle="Workspaces"
        actions={
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Pipeline settings"
              onClick={() => navigate({ page: "settings" })}
            >
              <Settings2 />
            </Button>
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Workspace
            </Button>
          </>
        }
      />
      <main className="flex-1 overflow-y-auto p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        {state.workspaces.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderGit2 />
              </EmptyMedia>
              <EmptyTitle>No Workspaces yet</EmptyTitle>
              <EmptyDescription>
                Point a Workspace at a project folder, then drop Ideas into its queue.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={() => setCreating(true)}>
                <Plus /> New Workspace
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <ul className="mx-auto grid max-w-3xl gap-2 md:grid-cols-2">
            {state.workspaces.map((workspace) => {
              const ideas = state.ideas.filter(
                (idea) => idea.workspaceId === workspace.id,
              );
              const queued = ideas.filter(
                (idea) => idea.stageId === null && idea.doneAt === null,
              ).length;
              const done = ideas.filter((idea) => idea.doneAt !== null).length;
              return (
                <li key={workspace.id}>
                  <Card
                    role="button"
                    tabIndex={0}
                    className="cursor-pointer gap-1 py-4 transition-colors hover:bg-accent/40"
                    onClick={() => openWorkspace(workspace.id)}
                    onKeyDown={(event) =>
                      event.key === "Enter" && openWorkspace(workspace.id)
                    }
                  >
                    <CardHeader className="px-4">
                      <CardTitle className="flex items-center gap-2">
                        {workspace.name}
                        {workspace.missing ? (
                          <Badge variant="destructive">Missing</Badge>
                        ) : null}
                      </CardTitle>
                      <CardDescription className="truncate font-mono text-xs">
                        {workspace.folder}
                      </CardDescription>
                      <CardDescription>
                        {queued} queued · {ideas.length - queued - done} in the Pipeline
                        {done > 0 ? ` · ${done} done` : ""}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <NewWorkspaceDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(id) => {
          setCreating(false);
          openWorkspace(id);
        }}
      />
    </div>
  );
}
