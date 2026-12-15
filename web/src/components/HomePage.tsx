import { Plus, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import type { AppState } from "../api";
import { needsYouByWorkspace, needsYouRows } from "../attention";
import { likelyWorkspace } from "../capture";
import {
  pressHandlers,
  STAGGER_STEP_MS,
  STAGGER_STEPS,
  stagger,
  useFirstDraw,
  usePresence,
} from "../decoration";
import { notAppliedByWorkspace } from "../githubStatus";
import { useGlide } from "../glide";
import { useKeepLook, useLooksOfVisit, useOncePerVisit, useVisit } from "../lastLook";
import { motionToken, reducedMotion } from "../motion";
import { isQueued } from "../place";
import { navigate, replaceRoute, useStepHere } from "../route";
import { settingsTabToOpen } from "../settingsTab";
import { sinceLook, sinceWords, thenState } from "../sinceLook";
import { useShortcut } from "../useShortcut";
import { ButtonCard, ButtonCardTrigger } from "./ButtonCard";
import { CaptureDialog, useCaptureAddress, useCaptureStep } from "./CaptureDialog";
import { FirstRunPicture } from "./EmptyPicture";
import { HomeWash } from "./HomeWash";
import { NeedsYouList, NeedsYouWords } from "./NeedsYou";
import { NewWorkspaceDialog } from "./NewWorkspaceDialog";
import { PageMain } from "./PageMain";
import { PipelinePicture } from "./PipelinePicture";
import { LimitedNotice, PlanMeter } from "./PlanMeter";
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
  // The cards rise in on Home's first draw only, never on a refresh from the Host (ticket 240).
  const firstDraw = useFirstDraw();
  // A card that arrives or goes glides the cards after it and New Workspace under them, so
  // nothing jumps (ticket 260); not while they rise on the first draw, which a glide would take
  // for a move.
  const cardsRoot = useRef<HTMLDivElement>(null);
  const resting = useRef<HTMLDivElement>(null);
  useGlide(firstDraw ? resting : cardsRoot);
  // The first run's empty state fades out where it was as the first Workspace arrives, and the
  // list that takes its place fades in (ticket 248).
  const empty = usePresence(state.workspaces.length === 0);
  const [listFadesIn] = useState(() => state.workspaces.length === 0);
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
  const workspaceIds = state.workspaces.map((workspace) => workspace.id);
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
    firstDraw && !reducedMotion()
      ? motionToken("reveal").duration +
        Math.min(index + 1, STAGGER_STEPS - 1) * STAGGER_STEP_MS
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
            <PlanMeter plan={state.plan} />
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
              <EmptyTitle className="font-semibold text-2xl tracking-display">
                No Workspaces yet
              </EmptyTitle>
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
        {state.workspaces.length === 0 ? null : (
          <div
            ref={cardsRoot}
            className={cn("mx-auto grid max-w-3xl gap-4", listFadesIn && "decor-appear")}
          >
            {/* What needs the Owner first, full width over the cards at any size; it rises in
                first, then the cards, one stagger (Storyboard 1, design language 1.6). */}
            <NeedsYouList
              state={state}
              rows={needs}
              nothingElseNeedsYou={notApplied.size === 0}
              className={cn(firstDraw && "decor-rise")}
              style={stagger(0)}
            />
            <ul className="grid gap-2 md:grid-cols-2">
              {state.workspaces.map((workspace, index) => {
                const ideas = state.ideas.filter(
                  (idea) => idea.workspaceId === workspace.id,
                );
                const inIdeaQueue = ideas.filter(isQueued).length;
                const done = ideas.filter((idea) => idea.doneAt !== null).length;
                return (
                  <li
                    key={workspace.id}
                    data-slot="workspace-card"
                    data-glide={`workspace:${workspace.id}`}
                    className={cn(firstDraw && "decor-rise")}
                    style={stagger(index + 1)}
                  >
                    {/* With a mouse it lifts and a Decor glow fades in behind it; under a finger
                      it presses in (ticket 240, design language 1.5). */}
                    <ButtonCard className="decor-lift decor-press gap-1 py-4">
                      <span aria-hidden className="decor-glow" />
                      <CardHeader className="px-4">
                        <CardTitle className="flex items-center gap-2">
                          <ButtonCardTrigger onClick={() => openWorkspace(workspace.id)}>
                            {workspace.name}
                          </ButtonCardTrigger>
                          {workspace.missing ? (
                            <Badge variant="attention">Missing</Badge>
                          ) : null}
                        </CardTitle>
                        <NeedsYouWords
                          needs={needsByWorkspace.get(workspace.id)}
                          notApplied={notApplied.get(workspace.id)}
                          className="text-sm"
                        />
                        <CardDescription className="truncate font-mono text-xs">
                          {workspace.folder}
                        </CardDescription>
                        <CardDescription>
                          {inIdeaQueue} in the Idea queue ·{" "}
                          {ideas.length - inIdeaQueue - done} on the Pipeline
                        </CardDescription>
                        <SinceLastLooked words={since.get(workspace.id) ?? null} />
                      </CardHeader>
                      {/* Under the counts, a picture of where its Ideas sit (ticket 247); a
                        Missing Workspace has only its Badge and words. */}
                      {workspace.missing ? null : (
                        <div className="mt-1 px-4">
                          {/* A new visit draws the picture afresh, from what was seen. */}
                          <PipelinePicture
                            key={visit}
                            state={state}
                            workspaceId={workspace.id}
                            seen={seenOf(workspace.id)}
                            glideAfter={glideAfter(index)}
                          />
                        </div>
                      )}
                    </ButtonCard>
                  </li>
                );
              })}
            </ul>
            {/* Home's rarest job, so a quiet Button under the cards: the loud thing on Home is
                opening a Workspace (ticket 260, Storyboards 1 and 14, design language 3.8). */}
            <Button
              data-glide="new-workspace"
              variant="outline"
              onClick={creating.show}
              className={cn(
                "justify-self-start pointer-coarse:h-11",
                firstDraw && "decor-rise",
              )}
              style={stagger(state.workspaces.length + 1)}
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

/** What moved since the last look, under a card's counts, in the Caption style (ticket 350, 1.2, 3.8). */
function SinceLastLooked({ words }: { words: string | null }) {
  if (words === null) return null;
  return (
    <CardDescription data-slot="since-last-look" className="text-xs">
      {words}
    </CardDescription>
  );
}
