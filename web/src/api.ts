/** A Device's side of `/api`: requests, and the live state every page shows. */
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type {
  AppState,
  ComposeRequest,
  Idea,
  MoveResponse,
  OpenSessionRequest,
  OpenSessionResponse,
  RecoverView,
  Route,
  RouteChange,
  SavedToBranch,
  Stage,
  StageChange,
  VersionInfo,
  Workspace,
} from "../../src/shared/api.ts";
import type { LaunchOverrides } from "../../src/shared/launch-options.ts";
import {
  type TranscriptPage,
  transcriptPath,
  transcriptSincePath,
} from "../../src/shared/transcript.ts";

export class ApiError extends Error {}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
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
  createWorkspace: (folder: string, name: string) =>
    request<Workspace>("POST", "/api/workspaces", { folder, name }),
  renameWorkspace: (id: string, name: string) =>
    request<void>("PATCH", `/api/workspaces/${id}`, { name }),
  deleteWorkspace: (id: string) => request<void>("DELETE", `/api/workspaces/${id}`),
  /** Clears an Idea's notes about board changes a sync didn't apply (#89). */
  dismissNotApplied: (ideaId: string) =>
    request<void>("DELETE", `/api/ideas/${ideaId}/not-applied`),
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
  moveIdea: (id: string, to: string | null, flowId: string | null = null) =>
    request<MoveResponse>("POST", `/api/ideas/${id}/moves`, {
      to,
      flowId: flowId ?? undefined,
    }),
  /** Starts a Flow for the Idea, at the Flow's first Stage. */
  startFlow: (id: string, flowId: string) =>
    request<MoveResponse>("POST", `/api/ideas/${id}/moves`, { flowId }),
  /** Moves the Idea along a Route of its Stage, to the Route's Stage or to Done. */
  takeRoute: (id: string, routeId: string, stopSessions?: boolean) =>
    request<MoveResponse>("POST", `/api/ideas/${id}/moves`, {
      route: routeId,
      stopSessions,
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

export type { AppState, Idea, Route, Stage, VersionInfo, Workspace };

/**
 * The state, kept current: fetched once, then again whenever the server says it changed,
 * whichever Device changed it.
 */
export function useAppState(): { state: AppState | undefined; refresh: () => void } {
  const [state, setState] = useState<AppState>();
  const refresh = useCallback(() => {
    request<AppState>("GET", "/api/state").then(setState, () => {});
  }, []);
  // The stream also carries the Transcript this Device reads, so it opens afresh when that
  // changes; each opening says `changed`, so the state catches up too.
  const reading = useSyncExternalStore(subscribeReader, () => reader?.sessionId);
  useEffect(() => {
    const events = new EventSource(
      reading ? `/api/events?transcript=${encodeURIComponent(reading)}` : "/api/events",
    );
    events.addEventListener("changed", refresh);
    events.addEventListener("transcript", () => {
      if (reader?.sessionId === reading) reader?.onChange();
    });
    // A page coming back from the background may have missed changes.
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      events.close();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, reading]);
  return { state, refresh };
}
