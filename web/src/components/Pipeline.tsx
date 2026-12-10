import { ArrowDown, ChevronDown } from "lucide-react";
import { Fragment, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import type { AppState, Idea, Stage, Workspace } from "../api";
import { IDEA_QUEUE, isQueued } from "../place";
import { AddIdeaForm } from "./AddIdeaForm";
import { IdeaCard } from "./IdeaCard";
import { IdeaSheet } from "./IdeaSheet";
import { StageRoutes } from "./StageRoutes";

interface Column {
  id: string;
  name: string;
  /** The Stage the column shows; undefined for the Idea queue. */
  stage?: Stage;
  ideas: Idea[];
}

/**
 * A Workspace's Idea queue and the Pipeline's Stages, each with its Routes and Ideas; tapping an
 * Idea opens its sheet. `vertical` stacks them top to bottom, joined by arrows, as a state
 * machine (a phone's board, and the panel beside a wide screen's terminal); otherwise they are
 * columns side by side. `currentIdeaId` marks the Idea whose Session is open beside it.
 */
export function Pipeline({
  state,
  workspace,
  vertical,
  currentIdeaId,
}: {
  state: AppState;
  workspace: Workspace;
  vertical: boolean;
  currentIdeaId?: string;
}) {
  const [openIdeaId, setOpenIdeaId] = useState<string>();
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
        current={idea.id === currentIdeaId}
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
    <>
      {vertical ? (
        columns.map((col, index) => (
          <Fragment key={col.id}>
            {index > 0 ? <PipelineArrow /> : null}
            {renderColumn(col)}
          </Fragment>
        ))
      ) : (
        <div className="flex h-full items-start gap-3">{columns.map(renderColumn)}</div>
      )}
      <IdeaSheet
        state={state}
        workspace={workspace}
        idea={openIdea}
        onOpenChange={(open) => !open && setOpenIdeaId(undefined)}
      />
    </>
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
