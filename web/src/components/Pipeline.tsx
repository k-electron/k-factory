import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { AppState, Idea, Workspace } from "../api";
import { attentionByIdea, needsYouByFlow } from "../attention";
import { useFirstDraw } from "../decoration";
import { setDoneOpen, useDoneOpenLines } from "../doneOpen";
import type { DropTarget, Reach } from "../drag";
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
import { landIn } from "../move";
import { IDEA_QUEUE, isQueued } from "../place";
import { AddIdeaForm } from "./AddIdeaForm";
import { BoardDrag } from "./BoardDrag";
import { FinishConfirmation } from "./FinishConfirmation";
import { FlowDot } from "./FlowDot";
import { IdeaChip } from "./IdeaChip";
import { IdeaSheet } from "./IdeaSheet";
import { MetroLine, Stop, StopCount } from "./MetroLine";
import { NeedsYouWords } from "./NeedsYou";
import { NoIdeasYet } from "./NoIdeasYet";
import { QueueDragHint } from "./QueueDragHint";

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
  const tabList = useRef<HTMLDivElement>(null);
  const openIdea = ideas.find((idea) => idea.id === place.ideaId);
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
  // What needs the Owner on each line, in words on its tab (ticket 452).
  const needsByFlow = needsYouByFlow(state.sessions, ideas);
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
      onOpen={() => place.open(idea.id)}
    />
  );
  const metroLine = (line: BoardLine, reach: (target: DropTarget) => Reach) => (
    <MetroLine
      lineKey={lineKey(line)}
      reach={reach}
      stages={line.stages}
      color={line.color}
      axis={vertical ? "column" : "row"}
      drawIn={firstDraw || entering === lineKey(line)}
      count={(stop) => ideasAt(ideas, line, stop).length}
      content={(stop) => ideasAt(ideas, line, stop).map(chip)}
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

  return (
    <FinishConfirmation sessions={state.sessions}>
      <BoardDrag
        ideas={ideas}
        stages={state.stages}
        lines={new Map(lines.map((line) => [lineKey(line), line]))}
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
                <AddIdeaForm workspaceId={workspace.id} quiet={quietAdd} />
                {ideas.length === 0 ? <NoIdeasYet /> : null}
                {queued.length > 0 ? <QueueDragHint /> : null}
                {queued.map(chip)}
              </Stop>
            </div>
            {vertical ? (
              <Tabs value={shown} onValueChange={pick} data-glide="flows">
                <TabsList
                  ref={tabList}
                  aria-label="Flows"
                  variant="line"
                  className="relative h-auto w-full justify-start overflow-x-auto"
                >
                  {lines.map((line) => (
                    <TabsTrigger
                      key={lineKey(line)}
                      value={lineKey(line)}
                      style={{ "--tab-colour": lineColour(line) } as CSSProperties}
                      // Each tab's own underline, in its Flow's colour, cross-fades under
                      // reduced motion; otherwise the one underline below glides between them.
                      // It sits 1 px under its tab, inside the bar, which clips what hangs below.
                      className="flex-none gap-1.5 group-data-[orientation=horizontal]/tabs:after:bottom-[-3px] after:bg-(--tab-colour) motion-safe:after:hidden motion-reduce:after:duration-(--motion-close-duration)"
                    >
                      {lineName(line)}
                      <StopCount count={activeOn(line)} />
                      <NeedsYouWords needs={needsByFlow.get(line.id)} />
                    </TabsTrigger>
                  ))}
                  <TabUnderline
                    list={tabList}
                    shown={shown}
                    colour={lineColour(lines.find((line) => lineKey(line) === shown))}
                  />
                </TabsList>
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
              lines.map((line) => (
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
              ))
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
      />
    </FinishConfirmation>
  );
}

/** A line's colour for its tab's underline: its Flow's, or the text's for the Stages on no Flow. */
function lineColour(line: BoardLine | undefined): string {
  return line?.color ? `var(--flow-${line.color})` : "var(--foreground)";
}

/** The underline's drawn width, scaled to the tab's: a transform, so it slides without layout. */
const UNDERLINE_WIDTH = 100;

/**
 * The selected Flow tab's underline (Primer's underline nav, ticket 241): one bar in the shown
 * Flow's colour that slides and stretches to the tab the Owner picks by transform, at `open`,
 * and follows its tab if the tab's width changes. Under reduced motion it gives way to each
 * tab's own underline, which cross-fades.
 */
function TabUnderline({
  list,
  shown,
  colour,
}: {
  list: RefObject<HTMLDivElement | null>;
  shown: string;
  colour: string;
}) {
  const [place, setPlace] = useState<{ x: number; y: number; width: number }>();
  const placed = place !== undefined;
  // It slides only once its first place is drawn, so it never slides in from the corner.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!placed || ready) return;
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, [placed, ready]);
  const measure = useCallback(() => {
    const tab = list.current?.querySelector<HTMLElement>(
      '[role="tab"][data-state="active"]',
    );
    if (!tab) return;
    // Where each tab's own underline sits: 2 px tall, 1 px below the tab, inside the bar,
    // which scrolls sideways and so clips anything hanging below its edge.
    const next = {
      x: tab.offsetLeft,
      y: tab.offsetTop + tab.offsetHeight + 1,
      width: tab.offsetWidth,
    };
    setPlace((now) =>
      now && now.x === next.x && now.y === next.y && now.width === next.width
        ? now
        : next,
    );
  }, [list]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: measure again when the tab changes.
  useLayoutEffect(measure, [measure, shown]);
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(root);
    for (const tab of root.querySelectorAll('[role="tab"]')) observer.observe(tab);
    return () => observer.disconnect();
  }, [list, measure]);
  return (
    <span
      aria-hidden
      data-slot="tab-underline"
      className={cn(
        "pointer-events-none absolute top-0 left-0 h-0.5 origin-left motion-reduce:hidden",
        // It takes its first place where it is, then slides from tab to tab.
        ready &&
          "transition-[transform,background-color] duration-(--motion-open-duration) ease-(--motion-open-easing)",
      )}
      style={{
        width: UNDERLINE_WIDTH,
        backgroundColor: colour,
        visibility: placed ? undefined : "hidden",
        transform: place
          ? `translate(${place.x}px, ${place.y}px) scaleX(${place.width / UNDERLINE_WIDTH})`
          : undefined,
      }}
    />
  );
}
