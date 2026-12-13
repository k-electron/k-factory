import { deviceValue } from "./deviceStorage.ts";
import {
  isSessionView,
  navigate,
  replaceEntryState,
  replacePlace,
  type SessionView,
  stepWithin,
} from "./route.ts";

/**
 * Which view of a Session opens (ticket 146): the one the Owner last chose on this Device, kept
 * in browser storage, so it outlives a reload and never reaches the Host. With no choice yet, a
 * phone opens the Reading view and a wider screen the Terminal view. A Session just opened with
 * its Prompt typed in and unsent opens in the Terminal view, where the Prompt is (ADR 0006).
 * An address that names a view opens that one over all of these (ticket 401).
 */

/** The view the Owner last chose on this Device, or null before any. */
const chosenView = deviceValue<SessionView | null>({
  name: "session-view",
  version: 1,
  empty: null,
  read: (value) => (isSessionView(value) ? value : undefined),
  // Before versions the view was stored bare.
  readUnversioned: (stored) => (isSessionView(stored) ? stored : undefined),
  write: (value) => value ?? undefined,
});

/**
 * The history entry of a Session just opened with its Prompt typed in is marked so, with the
 * Idea it was opened for. In the entry, not in storage: it holds through a reload of that page
 * and goes with it.
 */
interface OpenedEntry {
  promptTyped?: true;
  ideaId?: string;
  /** The Workspace a Workspace Session was opened for, such as Skills setup's (ticket 355). */
  workspaceId?: string;
}

const entry = (): OpenedEntry => {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null ? state : {};
};

const promptTypedHere = (): boolean => entry().promptTyped === true;

/**
 * Goes to a Session that a Move, an open or a Carry on has just typed a Prompt into. With the
 * Idea it was opened for, that Idea's name carries over to the Session's title (ticket 189).
 * `inPlace` puts it in the current place's history entry, as Carry on from a Session's page does
 * so Back never returns to the ended Session (ticket 405, Storyboard 11).
 */
export function openWithPromptTyped(
  sessionId: string,
  ideaId?: string,
  inPlace = false,
): void {
  const go = inPlace ? replacePlace : navigate;
  go({ page: "terminal", sessionId }, { promptTyped: true, ideaId }, ideaId);
}

/**
 * Goes to a Workspace Session just opened with its Prompt typed, such as Skills setup's. The
 * entry names its Workspace, so the page draws its TopBar whole before the state has the new
 * Session, and nothing in it shifts as it arrives (ticket 355, design language 1.6 rule 3).
 */
export function openWorkspaceSessionTyped(sessionId: string, workspaceId: string): void {
  navigate({ page: "terminal", sessionId }, { promptTyped: true, workspaceId });
}

/** The Workspace a Workspace Session's page was opened for, from its history entry. */
export const workspaceOpenedHere = (): string | undefined => entry().workspaceId;

/**
 * The Idea a Session's page was opened for, from its history entry: the page can name it before
 * the state has the new Session.
 */
export const ideaOpenedHere = (): string | undefined => entry().ideaId;

/** The view a Session's page opens in, on a phone-sized page or a wider one. */
export function openingView(phone: boolean): SessionView {
  if (promptTypedHere()) return "terminal";
  return chosenView.get() ?? (phone ? "reading" : "terminal");
}

/**
 * Keeps the Owner's choice of view on this Device. The page's entry no longer opens the
 * terminal for its Prompt: the Owner has chosen since.
 */
export function chooseView(view: SessionView): void {
  chosenView.set(view);
  if (!promptTypedHere()) return;
  const { promptTyped: _, ...rest } = entry();
  replaceEntryState(rest);
}

/**
 * Shows `view` of Session `sessionId` as a step of its own, so the phone's Back returns to the
 * view before (ticket 401, design language 3.1).
 */
export function showView(sessionId: string, view: SessionView): void {
  stepWithin({ page: "terminal", sessionId, view });
}

/**
 * Calls `listener` whenever the page goes to an entry with a Prompt just typed in, as when a Move
 * beside a Session's page carries on that same Session. Returns the unsubscribe.
 */
export function onPromptTyped(listener: () => void): () => void {
  const onPop = () => {
    if (promptTypedHere()) listener();
  };
  window.addEventListener("popstate", onPop);
  return () => window.removeEventListener("popstate", onPop);
}
