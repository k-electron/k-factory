import { Plus, Settings } from "lucide-react";
import {
  type ComponentProps,
  type CSSProperties,
  useEffect,
  useRef,
  useState,
} from "react";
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
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { AppState, Workspace } from "../api";
import { type NeedsYouRow, needsYouByWorkspace, needsYouRows } from "../attention";
import { likelyWorkspace } from "../capture";
import {
  pressHandlers,
  STAGGER_STEP_MS,
  STAGGER_STEPS,
  stagger,
  useFirstDraw,
  usePresence,
} from "../decoration";
import { type Departure, departureToDraw, forgetDeparture } from "../departure";
import { notAppliedByWorkspace } from "../githubStatus";
import { useGlide } from "../glide";
import { useKeepLook, useLooksOfVisit, useOncePerVisit, useVisit } from "../lastLook";
import {
  fullerWindow,
  PLAN_LINES,
  planMeaning,
  planStatus,
  planValueText,
} from "../meters";
import { landOn, motionToken, reducedMotion } from "../motion";
import { afterPageChange } from "../pageTransition";
import { isQueued } from "../place";
import { navigate, replaceRoute, useStepHere } from "../route";
import { settingsTabToOpen } from "../settingsTab";
import { sinceLook, sinceWords, thenState } from "../sinceLook";
import { workingTally } from "../status";
import { isWorking } from "../turn";
import { useShortcut } from "../useShortcut";
import { ButtonCard, ButtonCardTrigger } from "./ButtonCard";
import { CaptureDialog, useCaptureAddress, useCaptureStep } from "./CaptureDialog";
import { FirstRunPicture } from "./EmptyPicture";
import { Figure, Ink, TILE, TileLabel, TileStatus } from "./Figure";
import { HomeWash } from "./HomeWash";
import { LEVEL_FILL, levelOf, levelTone, Meter, meterNumber } from "./Meter";
import { NeedsYouList, NeedsYouWords, needsYouRowId } from "./NeedsYou";
import { NewWorkspaceDialog } from "./NewWorkspaceDialog";
import { PageMain } from "./PageMain";
import { PipelinePicture } from "./PipelinePicture";
import { LimitedNotice, PlanUsageDetail, usePlanNow } from "./PlanMeter";
import { StatusBadge } from "./StatusBadge";
import { TopBar } from "./TopBar";
import { UpdateFailedNotice, useFailedUpdate } from "./UpdateFailedNotice";

export function HomePage({ state }: { state: AppState }) {
  // The New Workspace Dialog is a step the phone's Back undoes (ticket 402, Storyboard 14).
  const creating = useStepHere("new-workspace");
  // Capture from Home, without walking to a board (ticket 432, Storyboard 20).
  const capturing = useCaptureStep();
  const likely = likelyWorkspace(state.workspaces);
  // C opens the capture on a fine pointer's keyboard (ticket 186), where Home can add one.
  const captureKey = useShortcut("capture", likely ? capturing.show : undefined);
  useCaptureAddress(likely !== undefined);
  // Arrived from a delete, Home draws the deleted Workspace's card where it was, then lets it go
  // once the page has crossed over: it fades out as the cards below glide up (ticket 358).
  const [departing, setDeparting] = useState(departureToDraw);
  const [gone] = useState(() => departing?.workspaceId);
  // The deleted one stays out though the Host's state may still hold it for a moment.
  const shownWorkspaces = state.workspaces.filter((workspace) => workspace.id !== gone);
  useEffect(() => {
    forgetDeparture();
    return afterPageChange(() => setDeparting(undefined));
  }, []);
  // The cards rise in on Home's first draw only, never on a refresh from the Host (ticket 240),
  // and not when arriving from a delete, where the page was already drawn with them.
  const firstDraw = useFirstDraw();
  const rising = firstDraw && gone === undefined;
  // A card that arrives or goes glides the cards after it and New Workspace under them, so
  // nothing jumps (ticket 260); not while they rise on the first draw, which a glide would take
  // for a move.
  const cardsRoot = useRef<HTMLDivElement>(null);
  useGlide(cardsRoot, { off: rising });
  // The first run's empty state fades out where it was as the first Workspace arrives, and the
  // list that takes its place fades in (ticket 248).
  const empty = usePresence(shownWorkspaces.length === 0);
  const [listFadesIn] = useState(() => shownWorkspaces.length === 0);
  // Each card leads with what needs the Owner in its Workspace (ticket 452, design language 3.8).
  const needsByWorkspace = needsYouByWorkspace(state.sessions, state.ideas);
  // Above the cards, each Session that needs the Owner, across every Workspace (ticket 471).
  const needs = needsYouRows(state);
  // And each Workspace's changes a sync didn't apply, which wait on the Owner too (ticket 364).
  const notApplied = notAppliedByWorkspace(state.ideas);
  // What moved in each Workspace since this Device last showed it (ticket 350): counted on each
  // visit's first draw against the looks as Home found them, and held for the visit, so a line
  // never appears, grows or goes while the Owner watches (design language 1.6, rule 3). Home
  // then keeps the looks up to what it shows.
  const visit = useVisit();
  const looks = useLooksOfVisit(visit);
  const workspaceIds = shownWorkspaces.map((workspace) => workspace.id);
  useKeepLook(state, workspaceIds, visit);
  const since = useOncePerVisit(
    visit,
    () =>
      new Map(
        workspaceIds.map((id) => [id, sinceWords(sinceLook(state, id, looks[id]))]),
      ),
  );
  // Where each Idea that Moved since stood, for the picture to glide it from once the card has
  // risen in; a picture reads it on its first draw only.
  const seenOf = (workspaceId: string) => {
    const seen = thenState(state, workspaceId, looks[workspaceId]);
    return seen === state ? undefined : seen;
  };
  const glideAfter = (index: number) =>
    rising && !reducedMotion()
      ? motionToken("reveal").duration +
        Math.min(index + 2, STAGGER_STEPS - 1) * STAGGER_STEP_MS
      : 0;
  // A failed Update shows here until a good one, and outranks Limited, which goes by itself
  // (ticket 176, design language 3.2).
  const failedUpdate = useFailedUpdate();
  const openWorkspace = (workspaceId: string) =>
    navigate({ page: "workspace", workspaceId });
  // A new Workspace opens its page once the state has it (ticket 200), so the page can offer
  // Skills setup; before that, its address would find no Workspace and come back Home.
  const [created, setCreated] = useState<string>();
  const arrived = created !== undefined && state.workspaces.some((w) => w.id === created);
  // It opens in the Dialog's place, so Back from it comes Home with the Dialog shut. Once, and
  // then forgotten: Home can still be drawn as the board's page change runs, and the Dialog's
  // step going would otherwise open the board a second time (issue 443).
  useEffect(() => {
    if (!arrived || !created) return;
    setCreated(undefined);
    const board = { page: "workspace", workspaceId: created } as const;
    if (creating.shown) replaceRoute(board);
    else navigate(board);
  }, [arrived, created, creating.shown]);

  return (
    <div className="flex h-full flex-col">
      <TopBar
        title="k-factory"
        subtitle="Workspaces"
        notice={
          <>
            <UpdateFailedNotice failed={failedUpdate} />
            <LimitedNotice plan={state.plan} outranked={failedUpdate !== null} />
          </>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Settings"
              onClick={() => navigate({ page: "settings", tab: settingsTabToOpen() })}
            >
              <Settings />
            </Button>
            {/* Home's TopBar Add, at its trailing edge: capture comes up several times a day
                (ticket 369's grill, question 4). With no Workspace there is nowhere to add, so it
                keeps its place unseen: the first Workspace brings it without moving the others. */}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Add Idea"
              className={cn(
                "decor-press pointer-coarse:size-11",
                likely ? null : "invisible",
              )}
              disabled={!likely}
              aria-hidden={!likely || undefined}
              {...pressHandlers}
              aria-keyshortcuts={captureKey}
              onClick={capturing.show}
            >
              <Plus />
            </Button>
          </>
        }
      />
      <PageMain className="relative isolate">
        <HomeWash />
        {empty === "gone" ? null : (
          <Empty
            inert={empty === "leaving"}
            aria-hidden={empty === "leaving" || undefined}
            className={cn(empty === "leaving" && "decor-leave absolute inset-x-3 top-3")}
          >
            <EmptyHeader>
              {/* A folder becoming a Metro line, drawn in once (ticket 248). */}
              <EmptyMedia className="max-w-full">
                <FirstRunPicture />
              </EmptyMedia>
              <EmptyTitle>No Workspaces yet</EmptyTitle>
              <EmptyDescription>
                Point a Workspace at a project folder, then drop Ideas into its Idea
                queue.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={creating.show}>
                <Plus /> New Workspace
              </Button>
            </EmptyContent>
          </Empty>
        )}
        {shownWorkspaces.length === 0 ? null : (
          <div
            ref={cardsRoot}
            className={cn(
              "mx-auto grid max-w-3xl gap-card",
              listFadesIn && "decor-appear",
            )}
          >
            {/* What needs the Owner first, full width over the cards at any size; it rises in
                first, then the tiles and the cards, one stagger (Storyboard 1, design 1.6). */}
            <NeedsYouList
              state={state}
              rows={needs}
              nothingElseNeedsYou={notApplied.size === 0}
              className={cn(rising && "decor-rise")}
              style={stagger(0)}
            />
            <HomeTiles
              state={state}
              rows={needs}
              className={cn(rising && "decor-rise")}
              style={stagger(1)}
            />
            <ul className="grid gap-grid md:grid-cols-2">
              {withDeparting(shownWorkspaces, departing).map((workspace, index) =>
                workspace.id === departing?.workspaceId ? (
                  <WorkspaceCard
                    key={workspace.id}
                    state={departing.state}
                    workspace={workspace}
                    leaving
                  />
                ) : (
                  <WorkspaceCard
                    key={workspace.id}
                    state={state}
                    workspace={workspace}
                    needs={needsByWorkspace.get(workspace.id)}
                    notApplied={notApplied.get(workspace.id)}
                    since={since.get(workspace.id) ?? null}
                    picture={{
                      visit,
                      seen: seenOf(workspace.id),
                      glideAfter: glideAfter(index),
                    }}
                    rises={rising}
                    style={stagger(index + 2)}
                    onOpen={() => openWorkspace(workspace.id)}
                  />
                ),
              )}
            </ul>
            {/* Home's rarest job, so a quiet Button under the cards: the loud thing on Home is
                opening a Workspace (ticket 260, Storyboards 1 and 14, design language 3.8). */}
            <Button
              data-glide="new-workspace"
              variant="outline"
              onClick={creating.show}
              className={cn(
                "justify-self-start pointer-coarse:h-11",
                rising && "decor-rise",
              )}
              style={stagger(shownWorkspaces.length + 2)}
            >
              <Plus /> New Workspace
            </Button>
          </div>
        )}
      </PageMain>
      {likely ? (
        <CaptureDialog workspaces={state.workspaces} workspaceId={likely} />
      ) : null}
      <NewWorkspaceDialog
        open={creating.shown}
        onOpenChange={(open) => (open ? creating.show() : creating.close())}
        workspaces={state.workspaces}
        // The Dialog stays until the Workspace exists, then the board takes its place.
        onCreated={setCreated}
      />
    </div>
  );
}

// Its line of meaning keeps room for two, at the tile's foot (ticket 839, 3.8).
const TILE_WORDS = "mt-auto min-h-[2lh] text-xs";

/**
 * Home's tiles (tickets 839 and 851, design language 3.8): plan usage and Working, each a quiet
 * block with its number, a status word and what it means now. The plan's opens both windows
 * (2.1); before a reading it keeps its slot unseen, so its arrival moves nothing (1.6, rule 3).
 */
function HomeTiles({
  state,
  rows,
  className,
  ...props
}: { state: AppState; rows: readonly NeedsYouRow[] } & ComponentProps<"div">) {
  const plan = usePlanNow(state.plan);
  const shown = fullerWindow(plan);
  const value = shown && Math.round(shown.window.usedPercentage);
  const meaning = planMeaning(plan);
  const level = levelOf(value, PLAN_LINES);
  const status = value === null ? "" : planStatus(value, plan.limited !== null);
  const tally = workingTally(state.sessions);
  const turn = turnRow(state, rows);
  const WorkingTile = turn ? ButtonCard : Card;
  return (
    <div className={cn("grid grid-cols-2 gap-grid", className)} {...props}>
      <Popover>
        <ButtonCard data-tile className={cn(TILE, "decor-press", !shown && "invisible")}>
          <TileLabel dot={LEVEL_FILL[level]}>
            <PopoverTrigger asChild>
              <ButtonCardTrigger className="after:rounded-lg">
                Plan usage
              </ButtonCardTrigger>
            </PopoverTrigger>
          </TileLabel>
          <Figure
            unit={shown?.name}
            value={meterNumber(value)}
            tone={levelTone(level)}
            className="text-display"
          />
          <TileStatus tone={levelTone(level)}>{status}</TileStatus>
          <Meter
            value={value}
            lines={PLAN_LINES}
            aria-label="Plan usage"
            aria-valuetext={
              shown ? `${planValueText(shown)}. ${status}. ${meaning}` : undefined
            }
          />
          <CardDescription data-slot="tile-line" className={TILE_WORDS}>
            {meaning ? <Ink words={meaning} /> : null}
          </CardDescription>
        </ButtonCard>
        <PopoverContent aria-label="Plan usage" className="grid gap-3 text-sm">
          <PopoverHeader>
            <PopoverTitle>Plan usage</PopoverTitle>
          </PopoverHeader>
          <PlanUsageDetail plan={plan} />
        </PopoverContent>
      </Popover>
      {/* Its line lands on the row whose turn it is, when one is (ticket 852). */}
      <WorkingTile className={cn(TILE, turn && "decor-press")} data-tile>
        <TileLabel dot={tally.of ? "bg-status-live" : "bg-muted-foreground"}>
          Working
        </TileLabel>
        <Figure
          value={`${tally.working}`}
          rest={`of ${tally.of}`}
          className="text-display"
        />
        <TileStatus>{tally.status}</TileStatus>
        <CardDescription data-slot="tile-line" className={TILE_WORDS}>
          {turn ? (
            <ButtonCardTrigger className="after:rounded-lg" onClick={() => landOn(turn)}>
              <Ink words={tally.words} />
            </ButtonCardTrigger>
          ) : (
            <Ink words={tally.words} />
          )}
        </CardDescription>
      </WorkingTile>
    </div>
  );
}

/**
 * Where the Owner's next turn is on Home (ticket 852): the id of the first Needs you row whose
 * Session is the Owner's turn, else of the card of the first Workspace with such a Session.
 */
function turnRow(state: AppState, rows: readonly NeedsYouRow[]): string | undefined {
  const turns = state.sessions.filter(
    (session) => session.state === "running" && !session.finished && !isWorking(session),
  );
  const row = rows.find(({ session }) => turns.includes(session));
  if (row) return needsYouRowId(row.session.id);
  const ideas = new Map(state.ideas.map((idea) => [idea.id, idea.workspaceId]));
  const at = new Set(
    turns.map(({ ideaId, workspaceId }) => (ideaId ? ideas.get(ideaId) : workspaceId)),
  );
  const workspace = state.workspaces.find(({ id }) => at.has(id));
  return workspace && workspaceCardId(workspace.id);
}

/** A Workspace card's id on Home, which a line can land on (ticket 852). */
const workspaceCardId = (workspaceId: string) => `workspace-${workspaceId}`;

/** What moved since the last look, under a card's counts, in the Caption style (ticket 350, 1.2, 3.8). */
function SinceLastLooked({ words }: { words: string | null }) {
  if (words === null) return null;
  return (
    <CardDescription data-slot="since-last-look" className="text-xs">
      <Ink words={words} />
    </CardDescription>
  );
}

/**
 * The Workspaces in Home's order, with the one a delete just took back where it stood, for as
 * long as it is drawn leaving (ticket 358).
 */
function withDeparting(
  shown: Workspace[],
  departing: Departure | undefined,
): Workspace[] {
  if (!departing) return shown;
  const before = departing.state.workspaces;
  const at = before.findIndex((workspace) => workspace.id === departing.workspaceId);
  const workspace = before[at];
  if (!workspace) return shown;
  // It goes back after the Workspaces that stood before it, as many as are still here.
  const ahead = before.slice(0, at).filter((each) => shown.some((w) => w.id === each.id));
  return [...shown.slice(0, ahead.length), workspace, ...shown.slice(ahead.length)];
}

/**
 * A Workspace's card on Home: its name, what needs the Owner, its folder and counts, and the
 * picture of where its Ideas sit. A card `leaving` is the one a delete just took, drawn where it
 * was for the glide to fade (ticket 358): a ghost, hidden from a screen reader and inert, whose
 * going the cards below glide up into.
 */
function WorkspaceCard({
  state,
  workspace,
  needs,
  notApplied,
  since = null,
  picture,
  rises = false,
  style,
  onOpen,
  leaving = false,
}: {
  state: AppState;
  workspace: Workspace;
  needs?: ComponentProps<typeof NeedsYouWords>["needs"];
  notApplied?: number;
  since?: string | null;
  picture?: { visit: number; seen: AppState | undefined; glideAfter: number };
  rises?: boolean;
  style?: CSSProperties;
  onOpen?: () => void;
  leaving?: boolean;
}) {
  const ideas = state.ideas.filter((idea) => idea.workspaceId === workspace.id);
  const inIdeaQueue = ideas.filter(isQueued).length;
  const done = ideas.filter((idea) => idea.doneAt !== null).length;
  return (
    <li
      data-slot="workspace-card"
      {...(leaving
        ? {
            "data-glide-ghost": `workspace:${workspace.id}`,
            "aria-hidden": true,
            inert: true,
          }
        : { "data-glide": `workspace:${workspace.id}` })}
      className={cn(rises && "decor-rise")}
      style={style}
    >
      {/* With a mouse it lifts 1 px and a Decor glow fades in behind it; under a finger it
          presses in (tickets 240 and 835, design language 1.5). It casts no shadow. */}
      <ButtonCard
        id={leaving ? undefined : workspaceCardId(workspace.id)}
        className="decor-lift decor-press gap-1"
      >
        <span aria-hidden className="decor-glow" />
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ButtonCardTrigger onClick={onOpen}>{workspace.name}</ButtonCardTrigger>
            {workspace.missing ? <StatusBadge state="missing" /> : null}
          </CardTitle>
          <NeedsYouWords
            needs={
              leaving
                ? needsYouByWorkspace(state.sessions, state.ideas).get(workspace.id)
                : needs
            }
            notApplied={notApplied}
            className="text-sm"
          />
          <CardDescription className="truncate font-mono text-code">
            {workspace.folder}
          </CardDescription>
          <CardDescription>
            {inIdeaQueue} in the Idea queue · {ideas.length - inIdeaQueue - done} on the
            Pipeline
          </CardDescription>
          <SinceLastLooked words={since} />
        </CardHeader>
        {/* Under the counts, a picture of where its Ideas sit (ticket 247); a Missing Workspace
            has only its Badge and words. */}
        {workspace.missing ? null : (
          <div className="mt-1">
            {/* A new visit draws the picture afresh, from what was seen. */}
            <PipelinePicture
              key={picture?.visit}
              state={state}
              workspaceId={workspace.id}
              seen={picture?.seen}
              glideAfter={picture?.glideAfter ?? 0}
            />
          </div>
        )}
      </ButtonCard>
    </li>
  );
}
