import { ArrowDown, ChevronDown, Settings2 } from "lucide-react";
import { Fragment, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import type { AppState, Idea, Stage, Workspace } from "../api";
import { useIsPhone } from "../hooks";
import { IDEA_QUEUE, isQueued } from "../place";
import { navigate } from "../route";
import { AddIdeaForm } from "./AddIdeaForm";
import { IdeaCard } from "./IdeaCard";
import { IdeaSheet } from "./IdeaSheet";
import { StageRoutes } from "./StageRoutes";
import { TopBar } from "./TopBar";
import { WorkspaceSettingsSheet } from "./WorkspaceSettingsSheet";

interface Column {
  id: string;
  name: string;
  /** The Stage the column shows; undefined for the Idea queue. */
  stage?: Stage;
  ideas: Idea[];
}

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
  const [openIdeaId, setOpenIdeaId] = useState<string>();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const ideas = state.ideas.filter((idea) => idea.workspaceId === workspace.id);
  const columns: Column[] = [
    {
      id: IDEA_QUEUE,
      name: "Idea queue",
      ideas: ideas.filter(isQueued),
    },
    ...state.stages.map((stage) => ({
      id: stage.id,
      name: stage.name,
      stage,
      ideas: ideas.filter((idea) => idea.stageId === stage.id),
    })),
  ];
  const running = new Set(
    state.sessions
      .filter((session) => session.state === "running")
      .map((session) => session.ideaId),
  );
  const openIdea = ideas.find((idea) => idea.id === openIdeaId);
  const done = ideas
    .filter((idea) => idea.doneAt !== null)
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const card = (idea: Idea) => (
    <li key={idea.id}>
      <IdeaCard
        idea={idea}
        stages={state.stages}
        running={running.has(idea.id)}
        onOpen={() => setOpenIdeaId(idea.id)}
      />
    </li>
  );

  const renderColumn = (col: Column) => (
    <section
      key={col.id}
      aria-label={col.name}
      className="flex min-h-0 flex-col gap-2 rounded-xl bg-muted/30 p-2 md:w-72 md:shrink-0"
    >
      <h2 className="flex items-center gap-2 px-1 font-medium text-sm">
        {col.name}
        <Badge variant="secondary">{col.ideas.length}</Badge>
      </h2>
      {col.stage ? <StageRoutes stage={col.stage} stages={state.stages} /> : null}
      {col.id === IDEA_QUEUE ? <AddIdeaForm workspaceId={workspace.id} /> : null}
      <ul className="grid gap-2">{col.ideas.map(card)}</ul>
      {col.ideas.length === 0 && col.id !== IDEA_QUEUE ? (
        <Empty className="flex-none border p-3 md:p-6">
          <EmptyHeader>
            <EmptyTitle className="font-normal text-muted-foreground text-xs">
              No Ideas here
            </EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : null}
      {col.id === IDEA_QUEUE && done.length > 0 ? (
        <Collapsible className="grid gap-2 pt-2">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="group h-10 w-full justify-start">
              Done
              <Badge variant="secondary">{done.length}</Badge>
              <ChevronDown className="ml-auto transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="grid gap-2">{done.map(card)}</ul>
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </section>
  );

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
          {columns.map((col, index) => (
            <Fragment key={col.id}>
              {index > 0 ? <PipelineArrow /> : null}
              {renderColumn(col)}
            </Fragment>
          ))}
        </main>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <main className="flex h-full items-start gap-3 p-3">
            {columns.map(renderColumn)}
          </main>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}
      <IdeaSheet
        state={state}
        workspace={workspace}
        idea={openIdea}
        onOpenChange={(open) => !open && setOpenIdeaId(undefined)}
      />
      <WorkspaceSettingsSheet
        state={state}
        workspace={workspace}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
    </div>
  );
}

/** The arrow between two Stages on a phone: the one hand-rolled piece, in shadcn's muted style. */
function PipelineArrow() {
  return (
    <div
      data-slot="pipeline-arrow"
      aria-hidden
      className="flex justify-center py-1 text-muted-foreground"
    >
      <ArrowDown className="size-4" />
    </div>
  );
}
