import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { AppState, Idea, Workspace } from "../api";
import { attentionByIdea } from "../attention";
import { setDoneOpen, useDoneOpenLines } from "../doneOpen";
import type { DropTarget, Reach } from "../drag";
import { contextByIdea } from "../meters";
import {
  type BoardLine,
  boardLines,
  ideasAt,
  lineKey,
  lineToOpen,
  NO_FLOW_LINE,
} from "../metro";
import { landIn } from "../move";
import { IDEA_QUEUE, isQueued } from "../place";
import { AddIdeaForm } from "./AddIdeaForm";
import { BoardDrag } from "./BoardDrag";
import { FinishConfirmation } from "./FinishConfirmation";
import { FlowDot } from "./FlowDot";
import { IdeaChip } from "./IdeaChip";
import { IdeaSheet } from "./IdeaSheet";
import { MetroLine, Stop, StopCount } from "./MetroLine";

/**
 * A Workspace's board (#95): the Idea queue, then each Flow as a Metro line in its colour, with
 * each Idea as a chip at its stop on its own Flow's line. Tapping a chip opens the Idea's sheet.
 * `vertical` runs the lines top to bottom and shows one at a time, picked by name (a phone's
 * board, and the panel beside a wide screen's terminal), opening on the line of the Idea whose
 * Session is open beside it, else of the Idea that moved last; otherwise every line is a row,
 * left to right. `currentIdeaId` marks the Idea whose Session is open beside it. Chips are
 * dragged along their lines (#96).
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
  const tabOf = lineKey;
  // The current Idea's Flow, while it's on one: its line is the one to show.
  const currentFlow =
    ideas.find((idea) => idea.id === currentIdeaId)?.flowId ?? undefined;
  const [shown, setShown] = useState(
    () =>
      currentFlow ??
      lineToOpen(
        ideas,
        state.moves,
        lines.map((line) => line.id),
      ) ??
      NO_FLOW_LINE,
  );
  // The panel stays beside the terminal as the current Idea moves onto another Flow.
  useEffect(() => {
    if (currentFlow) setShown(currentFlow);
  }, [currentFlow]);
  const openIdea = ideas.find((idea) => idea.id === openIdeaId);
  const doneOpenLines = useDoneOpenLines(workspace.id);

  const activeOn = (line: BoardLine) =>
    ideas.filter((idea) => idea.flowId === line.id && idea.doneAt === null).length;
  const queued = ideas.filter(isQueued);
  const running = new Set(
    state.sessions
      .filter((session) => session.state === "running")
      .map((session) => session.ideaId),
  );
  const finished = new Set(
    state.sessions.filter((session) => session.finished).map((session) => session.ideaId),
  );
  const attention = attentionByIdea(state.sessions);
  const context = contextByIdea(state.sessions);
  const flowOf = new Map(lines.map((line) => [line.id, line]));
  const chipFlow = (idea: Idea) =>
    isQueued(idea) || idea.doneAt !== null ? null : (flowOf.get(idea.flowId) ?? null);
  const chip = (idea: Idea) => (
    <IdeaChip
      key={idea.id}
      idea={idea}
      flow={chipFlow(idea)}
      running={running.has(idea.id)}
      finished={finished.has(idea.id)}
      attention={attention.get(idea.id) ?? null}
      context={context.get(idea.id) ?? null}
      current={idea.id === currentIdeaId}
      parentTitle={ideas.find((each) => each.id === idea.parentId)?.title}
      onOpen={() => setOpenIdeaId(idea.id)}
    />
  );
  const metroLine = (line: BoardLine, reach: (target: DropTarget) => Reach) => (
    <MetroLine
      lineKey={tabOf(line)}
      reach={reach}
      stages={line.stages}
      color={line.color}
      axis={vertical ? "column" : "row"}
      count={(stop) => ideasAt(ideas, line, stop).length}
      content={(stop) => ideasAt(ideas, line, stop).map(chip)}
      // Done stays open, or folded, on this Device across a reload (ticket 185).
      doneOpen={{
        open: doneOpenLines.includes(tabOf(line)),
        onOpenChange: (open) => setDoneOpen(workspace.id, tabOf(line), open),
      }}
    />
  );
  const lineName = (line: BoardLine) => (
    <>
      <FlowDot color={line.color} />
      {line.name}
    </>
  );

  return (
    <FinishConfirmation sessions={state.sessions}>
      <BoardDrag
        ideas={ideas}
        stages={state.stages}
        lines={new Map(lines.map((line) => [tabOf(line), line]))}
        chipFlow={chipFlow}
        // Beside a terminal, it switches to the Session a drop opens; the board stays put (#94).
        land={currentIdeaId === undefined ? () => {} : landIn}
      >
        {(reach) => (
          <div className="grid grid-cols-1 gap-4">
            <div className={cn("flex", vertical ? "flex-col" : "px-2")}>
              <Stop
                stop={{ id: IDEA_QUEUE, name: "Idea queue" }}
                axis={vertical ? "column" : "row"}
                count={queued.length}
                drop={{ target: { lineKey: null, stop: IDEA_QUEUE }, reach, color: null }}
              >
                <AddIdeaForm workspaceId={workspace.id} />
                {queued.map(chip)}
              </Stop>
            </div>
            {vertical ? (
              <Tabs value={shown} onValueChange={setShown} data-glide="flows">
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
                      {lineName(line)}
                      <StopCount count={activeOn(line)} />
                    </TabsTrigger>
                  ))}
                </TabsList>
                {lines.map((line) => (
                  <TabsContent
                    key={tabOf(line)}
                    value={tabOf(line)}
                    data-flow-color={line.color ?? undefined}
                    data-glide={`line:${tabOf(line)}`}
                    // The line picked fades in where the last one was (ticket 188).
                    className="motion-fade-through"
                  >
                    {metroLine(line, reach)}
                  </TabsContent>
                ))}
              </Tabs>
            ) : (
              lines.map((line) => (
                <section
                  key={tabOf(line)}
                  aria-label={`${line.name} line`}
                  data-flow-color={line.color ?? undefined}
                  data-glide={`line:${tabOf(line)}`}
                  className="grid gap-1"
                >
                  <h3 className="flex items-center gap-1.5 px-2 font-medium text-sm">
                    {lineName(line)}
                  </h3>
                  <div className="overflow-x-auto">{metroLine(line, reach)}</div>
                </section>
              ))
            )}
          </div>
        )}
      </BoardDrag>
      <IdeaSheet
        state={state}
        workspace={workspace}
        idea={openIdea}
        onOpenChange={(open) => !open && setOpenIdeaId(undefined)}
      />
    </FinishConfirmation>
  );
}
