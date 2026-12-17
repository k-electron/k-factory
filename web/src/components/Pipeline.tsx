import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { AppState, Idea, Workspace } from "../api";
import {
  answerByIdea,
  answerOrder,
  answerWords,
  attentionByIdea,
  needsYouByFlow,
  useAnswer,
} from "../attention";
import { useFirstDraw } from "../decoration";
import { setDoneOpen, useDoneOpenLines } from "../doneOpen";
import type { DropTarget, Reach } from "../drag";
import { useAsDrawn } from "../drawnPlaces";
import { setEmptyFlowsOpen, useEmptyFlowsOpen } from "../emptyFlowsOpen";
import { type FlowTabLine, hasWork } from "../flowTabs";
import { type IdeaSheetPlace, useLocalIdeaSheet } from "../ideaSheetPlace";
import { contextByIdea } from "../meters";
import {
  type BoardLine,
  boardLines,
  ideasAt,
  lineKey,
  lineToOpen,
  NO_FLOW_LINE,
} from "../metro";
import { compactsFirst, continuedSession } from "../move";
import { isQueued } from "../place";
import { useQueueOpen } from "../queueFold";
import { BoardDrag } from "./BoardDrag";
import { FinishConfirmation } from "./FinishConfirmation";
import { FlowDot } from "./FlowDot";
import { FlowTabs } from "./FlowTabs";
import { IdeaChip } from "./IdeaChip";
import { IdeaQueue } from "./IdeaQueue";
import { IdeaSheet } from "./IdeaSheet";
import { MetroLine, StopCount } from "./MetroLine";

/** Which line's tab shows on a phone's board, kept in the board's address (ticket 401). */
export interface FlowTabPlace {
  /** The line's key the address names, if any. */
  shown: string | undefined;
  /** Shows that line's tab as a step of its own, which the phone's Back undoes. */
  show: (key: string) => void;
}

/**
 * A Workspace's board (#95): the Idea queue, then each Flow as a Metro line in its colour, with
 * each Idea as a chip at its stop on its own Flow's line. Tapping a chip opens the Idea's sheet.
 * `vertical` runs the lines top to bottom and shows one at a time, picked by name (a phone's
 * board, and the panel beside a wide screen's terminal), opening on the line of the Idea whose
 * Session is open beside it, else the line that needs the Owner (ticket 452), else of the Idea
 * that moved last, each tab saying in words what needs the Owner on its line; otherwise every
 * line is a row, left to right. `currentIdeaId` marks the Idea whose Session is open beside it. Chips are
 * dragged along their lines (#96). A line draws in on the board's first draw and when its tab is
 * first shown, and the selected tab's underline glides between tabs in its Flow's colour
 * (ticket 241). `sheet` says where the Idea sheet is, which the board keeps in its address
 * (ticket 267), and `tab` which line's tab shows, kept there too (ticket 401); without them each
 * is the Pipeline's own.
 */
export function Pipeline({
  state,
  workspace,
  vertical,
  currentIdeaId,
  sheet,
  tab,
  quietAdd = false,
}: {
  state: AppState;
  workspace: Workspace;
  vertical: boolean;
  currentIdeaId?: string;
  sheet?: IdeaSheetPlace;
  tab?: FlowTabPlace;
  /** Add Idea waits as an outline Button, as while the offer to set up asks (ticket 355). */
  quietAdd?: boolean;
}) {
  const ownSheet = useLocalIdeaSheet();
  const place = sheet ?? ownSheet;
  const ideas = state.ideas.filter((idea) => idea.workspaceId === workspace.id);
  const lines = boardLines(
    state.stages,
    state.flows,
    ideas.some((idea) => idea.flowId === null && !isQueued(idea)),
  );
  // The current Idea's Flow, while it's on one: its line is the one to show.
  const currentFlow =
    ideas.find((idea) => idea.id === currentIdeaId)?.flowId ?? undefined;
  const [ownShown, setShown] = useState(
    () =>
      currentFlow ??
      lineToOpen(
        ideas,
        state.moves,
        lines.map((line) => line.id),
        state.sessions,
      ) ??
      NO_FLOW_LINE,
  );
  // A line draws in on the board's first draw, or when the Owner shows its tab for the first
  // time; never when a Move or a refresh brings it (ticket 241).
  const firstDraw = useFirstDraw();
  const shownBefore = useRef(new Set<string>());
  const [entering, setEntering] = useState<string>();
  // The tab the address keeps, while the board has its line; else the one it opened on.
  const shown =
    tab?.shown !== undefined && lines.some((line) => lineKey(line) === tab.shown)
      ? tab.shown
      : ownShown;
  useEffect(() => {
    shownBefore.current.add(shown);
  }, [shown]);
  const pick = (key: string) => {
    setEntering(shownBefore.current.has(key) ? undefined : key);
    if (tab) tab.show(key);
    else setShown(key);
  };
  // The panel stays beside the terminal as the current Idea moves onto another Flow.
  useEffect(() => {
    if (!currentFlow) return;
    setEntering(undefined);
    setShown(currentFlow);
  }, [currentFlow]);
  const openIdea = ideas.find((idea) => idea.id === place.ideaId);
  // Where the chips are drawn: back on the board, where it last drew them until it is in view,
  // so a Move made from a sheet glides from the Stop it left (ticket 365).
  const drawn = useAsDrawn(ideas, {
    board: currentIdeaId === undefined,
    covered: place.ideaId !== undefined,
  });
  const doneOpenLines = useDoneOpenLines(workspace.id);
  // The line the latest Finish landed on, until the board is left (ticket 366).
  const [landedLine, setLandedLine] = useState<string>();
  const emptyOpen = useEmptyFlowsOpen(workspace.id);
  const queueOpen = useQueueOpen(workspace.id);

  const activeOn = (line: BoardLine) =>
    drawn.filter((idea) => idea.flowId === line.id && idea.doneAt === null).length;
  const queued = drawn.filter(isQueued);
  const running = new Set(
    state.sessions
      .filter((session) => session.state === "running")
      .map((session) => session.ideaId),
  );
  // Ideas a Session of which has Claude Code at work on a turn (ticket 354).
  const working = new Set(
    state.sessions
      .filter((session) => session.state === "running" && session.turn === "working")
      .map((session) => session.ideaId),
  );
  const finished = new Set(
    state.sessions.filter((session) => session.finished).map((session) => session.ideaId),
  );
  const attention = attentionByIdea(state.sessions);
  // What needs the Owner on each line, in words on its tab (ticket 452).
  const needsByFlow = needsYouByFlow(state.sessions, ideas);
  // What a line's tab, and whether it has work, go by (ticket 499).
  const tabLine = (line: BoardLine): FlowTabLine => ({
    key: lineKey(line),
    active: activeOn(line),
    needs: needsByFlow.get(line.id),
  });
  const context = contextByIdea(state.sessions);
  const flowOf = new Map(lines.map((line) => [line.id, line]));
  const chipFlow = (idea: Idea) =>
    isQueued(idea) || idea.doneAt !== null ? null : (flowOf.get(idea.flowId) ?? null);
  const chipFace = (idea: Idea) => (
    <IdeaChip
      key={idea.id}
      idea={idea}
      flow={chipFlow(idea)}
      running={running.has(idea.id)}
      working={working.has(idea.id)}
      finished={finished.has(idea.id)}
      attention={attention.get(idea.id) ?? null}
      context={context.get(idea.id) ?? null}
      current={idea.id === currentIdeaId}
      parentTitle={ideas.find((each) => each.id === idea.parentId)?.title}
      onOpen={() => place.open(idea.id)}
    />
  );
  // A chip whose Session needs the Owner carries its Answer, the first of them the board's one
  // default Button (ticket 178, Storyboards 1 and 3).
  const answers = answerByIdea(
    state.sessions.filter((session) => ideas.some((idea) => idea.id === session.ideaId)),
  );
  const leading = [...answers.values()].sort(answerOrder)[0];
  const answer = useAnswer();
  const chip = (idea: Idea) => {
    const face = chipFace(idea);
    const session = answers.get(idea.id);
    if (!session) return face;
    const words = answerWords(session);
    return (
      <div
        key={idea.id}
        data-slot="chip-answer"
        className="flex w-full flex-wrap items-stretch gap-1"
      >
        {/* The chip is full width on its own; here it shares the row with its Answer, which
            goes under it where the stop is too narrow for both, so the title keeps its words
            whole (issue 794). */}
        <div className="min-w-0 flex-1 basis-32">{face}</div>
        <Button
          size="sm"
          variant={session === leading ? "default" : "outline"}
          className="h-auto min-h-8 shrink-0 pointer-coarse:min-h-11"
          aria-label={`${words} ${idea.title}`}
          onClick={() => answer(session, idea.id)}
        >
          {words}
        </Button>
      </div>
    );
  };
  const metroLine = (line: BoardLine, reach: (target: DropTarget) => Reach) => (
    <MetroLine
      lineKey={lineKey(line)}
      reach={reach}
      stages={line.stages}
      color={line.color}
      axis={vertical ? "column" : "row"}
      drawIn={firstDraw || entering === lineKey(line)}
      count={(stop) => ideasAt(drawn, line, stop).length}
      content={(stop) => ideasAt(drawn, line, stop).map(chip)}
      // Done stays open, or folded, on this Device across a reload (ticket 185).
      doneOpen={{
        open: doneOpenLines.includes(lineKey(line)),
        onOpenChange: (open) => setDoneOpen(workspace.id, lineKey(line), open),
      }}
    />
  );
  const lineName = (line: BoardLine) => (
    <>
      <FlowDot color={line.color} />
      {line.name}
    </>
  );

  // On a wide screen every line shows; the empty ones fold under one row after those with
  // work, open or folded on this Device (ticket 500).
  // A line a Finish just emptied stays with the busy ones, so its chip lands in view (ticket 366).
  const busy = (line: BoardLine) =>
    hasWork(tabLine(line)) || lineKey(line) === landedLine;
  const busyLines = lines.filter(busy);
  const emptyLines = lines.filter((line) => !busy(line));
  const lineSection = (line: BoardLine, reach: (target: DropTarget) => Reach) => (
    <section
      key={lineKey(line)}
      aria-label={`${line.name} line`}
      data-flow-color={line.color ?? undefined}
      data-glide={`line:${lineKey(line)}`}
      className="grid gap-1"
    >
      <h3 className="flex items-center gap-1.5 px-2 font-medium text-base tracking-title">
        {lineName(line)}
      </h3>
      <div className="overflow-x-auto">{metroLine(line, reach)}</div>
    </section>
  );

  return (
    <FinishConfirmation
      sessions={state.sessions}
      stages={state.stages}
      // A Finish lands in view: the Done fold opens on the Idea's line, kept open on this Device,
      // and the sheet, its work here over, closes (ticket 366, Storyboard 9 step 4).
      onFinished={(idea) => {
        setDoneOpen(workspace.id, idea.flowId ?? NO_FLOW_LINE, true);
        setLandedLine(idea.flowId ?? NO_FLOW_LINE);
        if (place.ideaId === idea.id) place.close();
      }}
    >
      <BoardDrag
        ideas={ideas}
        stages={state.stages}
        lines={new Map(lines.map((line) => [lineKey(line), line]))}
        chipFlow={chipFlow}
        compactsAt={(idea, stageId) =>
          compactsFirst(continuedSession(idea, stageId, state))
        }
      >
        {(reach) => (
          <div className="grid grid-cols-1 gap-4">
            <div className={cn("flex flex-col", !vertical && "px-2")}>
              <IdeaQueue
                workspaceId={workspace.id}
                queued={queued}
                empty={ideas.length === 0}
                oneColumn={vertical}
                open={queueOpen}
                quietAdd={quietAdd}
                reach={reach}
                chip={chip}
              />
            </div>
            {vertical ? (
              <Tabs value={shown} onValueChange={pick} data-glide="flows">
                <FlowTabs lines={lines} shown={shown} onPick={pick} tabLine={tabLine} />
                {lines.map((line) => (
                  <TabsContent
                    key={lineKey(line)}
                    value={lineKey(line)}
                    data-flow-color={line.color ?? undefined}
                    data-glide={`line:${lineKey(line)}`}
                    // The line picked fades in where the last one was (ticket 188).
                    className="motion-fade-through"
                  >
                    {metroLine(line, reach)}
                  </TabsContent>
                ))}
              </Tabs>
            ) : (
              <>
                {busyLines.map((line) => lineSection(line, reach))}
                {emptyLines.length > 0 ? (
                  <Collapsible
                    open={emptyOpen}
                    onOpenChange={(open) => setEmptyFlowsOpen(workspace.id, open)}
                    // It glides with the board, so a line coming or going moves it smoothly.
                    data-glide="empty-flows"
                    className="grid gap-4"
                  >
                    <CollapsibleTrigger className="flex min-h-9 w-fit items-center gap-2 rounded-md px-2 text-left text-muted-foreground text-sm pointer-coarse:min-h-11 [&[data-state=open]>svg]:rotate-90">
                      <ChevronRight
                        aria-hidden
                        className="size-4 shrink-0 transition-transform"
                      />
                      <span className="font-medium">Empty Flows</span>
                      <StopCount count={emptyLines.length} />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="grid gap-4">
                      {emptyLines.map((line) => lineSection(line, reach))}
                    </CollapsibleContent>
                  </Collapsible>
                ) : null}
              </>
            )}
          </div>
        )}
      </BoardDrag>
      <IdeaSheet
        state={state}
        workspace={workspace}
        idea={openIdea}
        onOpenChange={(open) => !open && place.close()}
        onOpenIdea={place.openInPlace}
        recovering={place.recovering}
        onRecover={place.recover}
        framed={place.framed}
      />
    </FinishConfirmation>
  );
}
