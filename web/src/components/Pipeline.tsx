import { useState } from "react";
import type { AppState, Idea, Workspace } from "../api";
import { DONE, IDEA_QUEUE, isQueued } from "../place";
import { AddIdeaForm } from "./AddIdeaForm";
import { FinishConfirmation } from "./FinishConfirmation";
import { IdeaChip } from "./IdeaChip";
import { IdeaSheet } from "./IdeaSheet";
import { MetroLine } from "./MetroLine";

/**
 * A Workspace's board: the Pipeline drawn as a Metro line (#95), with each Idea as a chip at its
 * stop. Tapping a chip opens the Idea's sheet. `vertical` runs the line top to bottom (a phone's
 * board, and the panel beside a wide screen's terminal); otherwise left to right.
 * `currentIdeaId` marks the Idea whose Session is open beside it.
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
  const at = (stop: string): Idea[] => {
    if (stop === IDEA_QUEUE) return ideas.filter(isQueued);
    if (stop === DONE)
      return ideas
        .filter((idea) => idea.doneAt !== null)
        .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
    return ideas.filter((idea) => idea.stageId === stop && idea.doneAt === null);
  };
  const running = new Set(
    state.sessions
      .filter((session) => session.state === "running")
      .map((session) => session.ideaId),
  );
  const finished = new Set(
    state.sessions.filter((session) => session.finished).map((session) => session.ideaId),
  );
  const openIdea = ideas.find((idea) => idea.id === openIdeaId);
  const chip = (idea: Idea) => (
    <IdeaChip
      key={idea.id}
      idea={idea}
      running={running.has(idea.id)}
      finished={finished.has(idea.id)}
      current={idea.id === currentIdeaId}
      onOpen={() => setOpenIdeaId(idea.id)}
    />
  );

  return (
    <FinishConfirmation sessions={state.sessions}>
      <MetroLine
        stages={state.stages}
        axis={vertical ? "column" : "row"}
        count={(stop) => at(stop).length}
        content={(stop) => (
          <>
            {stop === IDEA_QUEUE ? <AddIdeaForm workspaceId={workspace.id} /> : null}
            {at(stop).map(chip)}
          </>
        )}
      />
      <IdeaSheet
        state={state}
        workspace={workspace}
        idea={openIdea}
        onOpenChange={(open) => !open && setOpenIdeaId(undefined)}
      />
    </FinishConfirmation>
  );
}
