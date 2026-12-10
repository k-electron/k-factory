import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { AppState, Idea, Workspace } from "../api";
import { flowDot } from "../flowColor";
import { type BoardLine, boardLines, lineToOpen } from "../metro";
import { DONE, IDEA_QUEUE, isQueued } from "../place";
import { AddIdeaForm } from "./AddIdeaForm";
import { FinishConfirmation } from "./FinishConfirmation";
import { IdeaChip } from "./IdeaChip";
import { IdeaSheet } from "./IdeaSheet";
import { MetroLine, Stop } from "./MetroLine";

/** The Tabs value for the line of Stages on no Flow, which has no id. */
const NO_FLOW = "__none";

/**
 * A Workspace's board (#95): the Idea queue, then each Flow as a Metro line in its colour, with
 * each Idea as a chip at its stop on its own Flow's line. Tapping a chip opens the Idea's sheet.
 * `vertical` runs the lines top to bottom and shows one at a time, picked by name (a phone's
 * board, and the panel beside a wide screen's terminal), opening on the line of the Idea that
 * moved last; otherwise every line is a row, left to right. `currentIdeaId` marks the Idea whose Session is open beside it.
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
  const lines = boardLines(
    state.stages,
    state.flows,
    ideas.some((idea) => idea.flowId === null && !isQueued(idea)),
  );
  const tabOf = (line: BoardLine) => line.id ?? NO_FLOW;
  const [shown, setShown] = useState(
    () =>
      lineToOpen(
        ideas,
        state.moves,
        lines.map((line) => line.id),
      ) ?? NO_FLOW,
  );
  const openIdea = ideas.find((idea) => idea.id === openIdeaId);

  const onLine = (line: BoardLine) => ideas.filter((idea) => idea.flowId === line.id);
  const at = (line: BoardLine, stop: string): Idea[] => {
    const here = onLine(line);
    if (stop === DONE)
      return here
        .filter((idea) => idea.doneAt !== null)
        .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
    return here.filter((idea) => idea.stageId === stop && idea.doneAt === null);
  };
  const queued = ideas.filter(isQueued);
  const running = new Set(
    state.sessions
      .filter((session) => session.state === "running")
      .map((session) => session.ideaId),
  );
  const finished = new Set(
    state.sessions.filter((session) => session.finished).map((session) => session.ideaId),
  );
  const flowOf = new Map(lines.map((line) => [line.id, line]));
  const chip = (idea: Idea) => (
    <IdeaChip
      key={idea.id}
      idea={idea}
      flow={
        idea.flowId === null && isQueued(idea) ? null : (flowOf.get(idea.flowId) ?? null)
      }
      running={running.has(idea.id)}
      finished={finished.has(idea.id)}
      current={idea.id === currentIdeaId}
      onOpen={() => setOpenIdeaId(idea.id)}
    />
  );
  const metro = (line: BoardLine) => (
    <MetroLine
      stages={line.stages}
      color={line.color}
      axis={vertical ? "column" : "row"}
      count={(stop) => at(line, stop).length}
      content={(stop) => at(line, stop).map(chip)}
    />
  );
  const name = (line: BoardLine) => (
    <>
      <span
        aria-hidden
        className={cn("size-2 shrink-0 rounded-full", flowDot(line.color))}
      />
      {line.name}
    </>
  );

  return (
    <FinishConfirmation sessions={state.sessions}>
      <div className="grid grid-cols-1 gap-4">
        <div className={cn("flex", vertical ? "flex-col" : "px-2")}>
          <Stop
            stop={{ id: IDEA_QUEUE, name: "Idea queue" }}
            axis={vertical ? "column" : "row"}
            count={queued.length}
          >
            <AddIdeaForm workspaceId={workspace.id} />
            {queued.map(chip)}
          </Stop>
        </div>
        {vertical ? (
          <Tabs value={shown} onValueChange={setShown}>
            <TabsList
              aria-label="Flows"
              variant="line"
              className="h-auto w-full justify-start overflow-x-auto"
            >
              {lines.map((line) => (
                <TabsTrigger
                  key={tabOf(line)}
                  value={tabOf(line)}
                  className="flex-none gap-1.5"
                >
                  {name(line)}
                  <Badge variant="secondary" className="h-4 min-w-4 px-1 text-[10px]">
                    {onLine(line).filter((idea) => idea.doneAt === null).length}
                  </Badge>
                </TabsTrigger>
              ))}
            </TabsList>
            {lines.map((line) => (
              <TabsContent
                key={tabOf(line)}
                value={tabOf(line)}
                data-flow-color={line.color ?? undefined}
              >
                {metro(line)}
              </TabsContent>
            ))}
          </Tabs>
        ) : (
          lines.map((line) => (
            <section
              key={tabOf(line)}
              aria-label={`${line.name} line`}
              data-flow-color={line.color ?? undefined}
              className="grid gap-1"
            >
              <h3 className="flex items-center gap-1.5 px-2 font-medium text-sm">
                {name(line)}
              </h3>
              <div className="overflow-x-auto">{metro(line)}</div>
            </section>
          ))
        )}
      </div>
      <IdeaSheet
        state={state}
        workspace={workspace}
        idea={openIdea}
        onOpenChange={(open) => !open && setOpenIdeaId(undefined)}
      />
    </FinishConfirmation>
  );
}
