import { deviceValue } from "./deviceStorage.ts";
import { navigate } from "./route.ts";

/**
 * Which view of a Session opens (ticket 146): the one the Owner last chose on this Device, kept
 * in browser storage, so it outlives a reload and never reaches the Host. With no choice yet, a
 * phone opens the Reading view and a wider screen the Terminal view. A Session just opened with
 * its Prompt typed in and unsent opens in the Terminal view, where the Prompt is (ADR 0006).
 */

export type SessionView = "reading" | "terminal";

export const isSessionView = (value: unknown): value is SessionView =>
  value === "reading" || value === "terminal";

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
 * Marks the history entry of a Session just opened with its Prompt typed in. In the entry, not
 * in storage: it holds through a reload of that page and goes with it.
 */
const PROMPT_TYPED = { promptTyped: true };

function promptTypedHere(): boolean {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null && "promptTyped" in state;
}

/** Goes to a Session that a Move, an open or a Carry on has just typed a Prompt into. */
export function openWithPromptTyped(sessionId: string): void {
  navigate({ page: "terminal", sessionId }, PROMPT_TYPED);
}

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
  if (promptTypedHere()) window.history.replaceState(null, "", window.location.href);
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
