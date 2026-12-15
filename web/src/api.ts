/** A Device's side of `/api`: requests, and the live state every page shows. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type {
  AppState,
  ComposeRequest,
  FolderListing,
  HostSettings,
  Idea,
  MoveResponse,
  NotAppliedField,
  OpenSessionRequest,
  OpenSessionResponse,
  RecoverView,
  Route,
  RouteChange,
  SavedToBranch,
  Stage,
  StageChange,
  UpdateRecord,
  VersionInfo,
  Workspace,
} from "../../src/shared/api.ts";
import type { LaunchOverrides } from "../../src/shared/launch-options.ts";
import {
  type TranscriptPage,
  transcriptPath,
  transcriptSincePath,
} from "../../src/shared/transcript.ts";
import { HOST_FOUND, type HostLink, type HostStatus, keepHostLink } from "./hostLink.ts";

export class ApiError extends Error {}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(path, {
    method,
    signal,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`;
    try {
      message = ((await response.json()) as { error?: string }).error ?? message;
    } catch {
      // Not JSON.
    }
    throw new ApiError(message);
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  /** The commit the Host runs and how its last update went (#8). */
  version: () => request<VersionInfo>("GET", "/api/version"),
  /** Starts the hourly update's run now; answers once it is asked for (ticket 390). */
  updateNow: () => request<void>("POST", "/api/update"),
  /** One folder's folders under Home on the Host; with no path, where the picker opens (ticket 7). */
  listFolders: (path?: string) =>
    request<FolderListing>(
      "GET",
      path === undefined
        ? "/api/folders"
        : `/api/folders?path=${encodeURIComponent(path)}`,
    ),
  createWorkspace: (folder: string, name: string) =>
    request<Workspace>("POST", "/api/workspaces", { folder, name }),
  renameWorkspace: (id: string, name: string) =>
    request<void>("PATCH", `/api/workspaces/${id}`, { name }),
  deleteWorkspace: (id: string) => request<void>("DELETE", `/api/workspaces/${id}`),
  /** Keeps GitHub's value for every board change a sync didn't apply (#89, ticket 363). */
  keepGitHubs: (ideaId: string) =>
    request<void>("DELETE", `/api/ideas/${ideaId}/not-applied`),
  /** Settles one field's board change a sync didn't apply, as its Use mine does (ticket 363). */
  clearNotApplied: (ideaId: string, field: NotAppliedField) =>
    request<void>("DELETE", `/api/ideas/${ideaId}/not-applied/${field}`),
  /** Reads the Workspace's Issues back from GitHub onto the board (#88). */
  syncWorkspace: (id: string) => request<void>("POST", `/api/workspaces/${id}/sync`),
  setOverrides: (workspaceId: string, stageId: string, overrides: LaunchOverrides) =>
    request<void>(
      "PUT",
      `/api/workspaces/${workspaceId}/overrides/${stageId}`,
      overrides,
    ),
  updateStage: (id: string, change: StageChange) =>
    request<void>("PATCH", `/api/stages/${id}`, change),
  /** Adds a Stage at the end of the Pipeline. */
  addStage: (name: string) => request<Stage>("POST", "/api/stages", { name }),
  /** Puts the Stages in this order; it must name every Stage once. */
  reorderStages: (ids: string[]) => request<void>("PUT", "/api/stages/order", { ids }),
  /** Changes the Host's own settings (ticket 656): whether to carry on after the plan's limit. */
  setSettings: (settings: HostSettings) =>
    request<HostSettings>("PUT", "/api/settings", settings),
  /** Removes an empty Stage. A Stage that holds Ideas is refused, naming them. */
  deleteStage: (id: string) => request<void>("DELETE", `/api/stages/${id}`),
  /** Adds a Route at the end of a Stage's Routes, to a Stage or, with null, to Done. */
  addRoute: (stageId: string, name: string, to: string | null) =>
    request<Route>("POST", `/api/stages/${stageId}/routes`, { name, to }),
  /** Renames a Route or changes where it goes. */
  updateRoute: (id: string, change: RouteChange) =>
    request<void>("PATCH", `/api/routes/${id}`, change),
  reorderRoutes: (stageId: string, ids: string[]) =>
    request<void>("PUT", `/api/stages/${stageId}/routes/order`, { ids }),
  deleteRoute: (id: string) => request<void>("DELETE", `/api/routes/${id}`),
  /** Changes a Flow's one line on when to pick it (ticket 253). */
  updateFlow: (id: string, change: { description: string }) =>
    request<void>("PATCH", `/api/flows/${id}`, change),
  createIdea: (workspaceId: string, title: string, notes = "") =>
    request<Idea>("POST", `/api/workspaces/${workspaceId}/ideas`, { title, notes }),
  /** Adds a decision under the Idea, on a Flow that answers decisions (#91). */
  addChild: (parentId: string, title: string, flowId: string) =>
    request<Idea>("POST", `/api/ideas/${parentId}/children`, { title, flowId }),
  updateIdea: (id: string, change: { title?: string; notes?: string; issue?: string }) =>
    request<Idea>("PATCH", `/api/ideas/${id}`, change),
  /**
   * Moves the Idea to a Stage, or back to the Idea queue with null. `flowId` names the Flow it
   * goes through the Stage on; with null the Idea keeps its Flow where that goes through.
   */
  moveIdea: (
    id: string,
    to: string | null,
    flowId: string | null = null,
    compactFirst?: boolean,
  ) =>
    request<MoveResponse>("POST", `/api/ideas/${id}/moves`, {
      to,
      flowId: flowId ?? undefined,
      compactFirst,
    }),
  /** Starts a Flow for the Idea, at the Flow's first Stage. */
  startFlow: (id: string, flowId: string) =>
    request<MoveResponse>("POST", `/api/ideas/${id}/moves`, { flowId }),
  /** Moves the Idea along a Route of its Stage, to the Route's Stage or to Done. */
  takeRoute: (
    id: string,
    routeId: string,
    stopSessions?: boolean,
    compactFirst?: boolean,
  ) =>
    request<MoveResponse>("POST", `/api/ideas/${id}/moves`, {
      route: routeId,
      stopSessions,
      compactFirst,
    }),
  /**
   * Finishes an Idea at any Stage: it leaves the Pipeline and is Done. Its Sessions keep
   * running unless `stopSessions` (#84).
   */
  finishIdea: (id: string, stopSessions?: boolean) =>
    request<Idea>("POST", `/api/ideas/${id}/finish`, { stopSessions }),
  deleteIdea: (id: string) => request<void>("DELETE", `/api/ideas/${id}`),
  openSession: (ideaId: string, body: OpenSessionRequest) =>
    request<OpenSessionResponse>("POST", `/api/ideas/${ideaId}/sessions`, body),
  stopSession: (id: string) => request<void>("DELETE", `/api/sessions/${id}`),
  /**
   * Opens Skills setup's Workspace Session, with its command typed and unsent, or returns the
   * one that runs (ticket 199).
   */
  openSkillsSetup: (workspaceId: string) =>
    request<OpenSessionResponse>("POST", `/api/workspaces/${workspaceId}/skills-setup`),
  /** Not now to Skills setup: kept on the Host, so no Device offers it again (ticket 198). */
  skillsSetupNotNow: (workspaceId: string) =>
    request<void>("POST", `/api/workspaces/${workspaceId}/skills-setup/not-now`),
  /**
   * Opens a new Session where a stopped one left off: same Stage, Launch options and folder,
   * resuming its conversation (ticket 149).
   */
  carryOn: (id: string) =>
    request<OpenSessionResponse>("POST", `/api/sessions/${id}/carry-on`),
  /** What Recover shows for an Idea: its conversations and the folder's unsaved work (ticket 152). */
  recover: (ideaId: string) =>
    request<RecoverView>("GET", `/api/ideas/${ideaId}/recover`),
  /** Carries on in one of the Idea's conversations, in a new Session at its Stage (ticket 152). */
  carryOnIn: (ideaId: string, conversationId: string) =>
    request<OpenSessionResponse>("POST", `/api/ideas/${ideaId}/recover/carry-on`, {
      conversationId,
    }),
  /** A page of one of the Idea's past conversations, read only: the latest, or the one `before` (ticket 267). */
  pastTranscript: (ideaId: string, conversationId: string, before?: string) =>
    request<TranscriptPage>(
      "GET",
      `/api/ideas/${encodeURIComponent(ideaId)}/recover/conversations/${encodeURIComponent(conversationId)}/transcript${
        before === undefined ? "" : `?before=${encodeURIComponent(before)}`
      }`,
    ),
  /** Commits the Workspace folder's unsaved work to a new rescue branch (ticket 152). */
  saveToBranch: (ideaId: string) =>
    request<SavedToBranch>("POST", `/api/ideas/${ideaId}/recover/save`),
  /**
   * Sends the Compose field's message into the Session's Claude Code: pasted, then Enter
   * (ticket 144). Refused once Claude Code isn't running.
   */
  sendMessage: (id: string, text: string) =>
    request<void>("POST", `/api/sessions/${id}/messages`, {
      text,
    } satisfies ComposeRequest),
  /** Pastes a Compose field draft into the Session's Claude Code input, unsent (ticket 144). */
  carryDraft: (id: string, text: string) =>
    request<void>("POST", `/api/sessions/${id}/draft`, { text } satisfies ComposeRequest),
  /** A page of a Session's Transcript: the latest, or the one `before` a cursor (ticket 141). */
  transcript: (id: string, before?: string) =>
    request<TranscriptPage>("GET", transcriptPath(id, before)),
  /**
   * A Session's turns from a `since` cursor a page answered to the latest: that page's turns
   * as they are now, and any after them (ticket 143).
   */
  transcriptSince: (id: string, since: string) =>
    request<TranscriptPage>("GET", transcriptSincePath(id, since)),
};

/** The Session whose Transcript this Device reads now (ticket 143), and who hears of it. */
let reader: { sessionId: string; onChange: () => void } | undefined;
const readerListeners = new Set<() => void>();

function setReader(next: typeof reader): void {
  reader = next;
  for (const listener of readerListeners) listener();
}

function subscribeReader(listener: () => void): () => void {
  readerListeners.add(listener);
  return () => readerListeners.delete(listener);
}

/**
 * Hears of each change to Session `sessionId`'s Transcript, through the app's one changes
 * stream, which follows it while this Device reads it (ticket 143). Called once as the stream
 * opens, and again as it reopens, so nothing missed meanwhile stays missed. One Transcript is
 * read at a time: the latest call wins. Returns a stop.
 */
export function onTranscriptChange(sessionId: string, onChange: () => void): () => void {
  const mine = { sessionId, onChange };
  setReader(mine);
  return () => {
    if (reader === mine) setReader(undefined);
  };
}

export type { AppState, Idea, Route, Stage, UpdateRecord, VersionInfo, Workspace };

/**
 * How long a read of the state may take before it counts as failed: past 10 s the Owner is told
 * what is happening (principle 21). A behaviour timing, not a motion token.
 */
const READ_TIMEOUT_MS = 10_000;

/**
 * How long the Host must stay unreachable before the page says so, so a blip as a phone wakes
 * doesn't flash a notice. A behaviour timing, not a motion token.
 */
export const HOST_GRACE_MS = 1000;

/**
 * What a page shows about reaching the Host (ticket 171, design language §3.2): the Host link's
 * status, `lost` only once it has lasted longer than a blip, and how to try again now.
 */
export interface HostView extends HostStatus {
  /** Tries the Host again now. */
  retry(): void;
}

/**
 * The state, kept current: read once, then again whenever the server says it changed, whichever
 * Device changed it, along with whether the Host can be reached and how old the state is.
 */
export function useAppState(): { state: AppState | undefined; host: HostView } {
  const [state, setState] = useState<AppState>();
  const [status, setStatus] = useState<HostStatus>(HOST_FOUND);
  const link = useRef<HostLink>(undefined);
  // The stream also carries the Transcript this Device reads (ticket 143), so it opens afresh
  // when that changes; each opening says `changed`, so the state catches up too.
  const reading = useSyncExternalStore(subscribeReader, () => reader?.sessionId);
  const readingNow = useRef(reading);
  readingNow.current = reading;
  useEffect(() => {
    const host = keepHostLink({
      open: (changed, heard) => {
        const following = readingNow.current;
        const events = new EventSource(
          following
            ? `/api/events?transcript=${encodeURIComponent(following)}`
            : "/api/events",
        );
        events.addEventListener("changed", changed);
        events.addEventListener("heartbeat", heard);
        events.addEventListener("transcript", () => {
          heard();
          if (reader?.sessionId === following) reader?.onChange();
        });
        return events;
      },
      read: () =>
        request<AppState>(
          "GET",
          "/api/state",
          undefined,
          AbortSignal.timeout(READ_TIMEOUT_MS),
        ).then(setState),
      wake: (wake) => {
        const ifVisible = () => document.visibilityState !== "hidden" && wake();
        document.addEventListener("visibilitychange", ifVisible);
        window.addEventListener("online", ifVisible);
        return () => {
          document.removeEventListener("visibilitychange", ifVisible);
          window.removeEventListener("online", ifVisible);
        };
      },
      status: setStatus,
    });
    link.current = host;
    return () => host.close();
  }, []);
  const followed = useRef(reading);
  useEffect(() => {
    if (followed.current === reading) return;
    followed.current = reading;
    link.current?.retry();
  }, [reading]);
  const lost = useLasting(status.lost, HOST_GRACE_MS);
  const retry = useCallback(() => link.current?.retry(), []);
  return { state, host: { lost, readAt: status.readAt, retry } };
}

/** Whether `on` has held for `ms`; false again as soon as it doesn't. */
function useLasting(on: boolean, ms: number): boolean {
  const [lasted, setLasted] = useState(false);
  useEffect(() => {
    if (!on) {
      setLasted(false);
      return;
    }
    const timer = setTimeout(() => setLasted(true), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return on && lasted;
}
