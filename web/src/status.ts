/**
 * The one set of states (ticket 836, design language 2.2), each with one label, one colour role
 * from 1.1 and one mark from 1.7, so a state reads the same on every page.
 */
import { BellRing, FolderX, MessageCircleQuestion } from "lucide-react";
import type { Session } from "../../src/shared/api.ts";
import { isWorking } from "./turn.ts";

/** The marks that are lucide icons, by name. */
export const STATUS_ICONS = { MessageCircleQuestion, BellRing, FolderX };
export type StatusIcon = keyof typeof STATUS_ICONS;

interface Status {
  label: string;
  role: "Neutral" | "Live" | "Attention" | "Done";
  /** None where words alone carry a neutral state (1.1). */
  mark: "filled dot" | "ringed dot" | "Spinner" | StatusIcon | null;
}

/** Every state, in the Status table's order. */
export const STATUS = {
  working: { label: "Working", role: "Live", mark: "filled dot" },
  "your-turn": { label: "Your turn", role: "Live", mark: "filled dot" },
  running: { label: "Running", role: "Live", mark: "filled dot" },
  waiting: { label: "Waiting for you", role: "Attention", mark: "MessageCircleQuestion" },
  bell: { label: "Rang the bell", role: "Attention", mark: "BellRing" },
  finished: { label: "Finished", role: "Done", mark: "ringed dot" },
  exited: { label: "Exited", role: "Neutral", mark: null },
  stopped: { label: "Stopped", role: "Neutral", mark: null },
  closed: { label: "Closed", role: "Neutral", mark: null },
  cleared: { label: "Cleared", role: "Neutral", mark: null },
  "no-session": { label: "No Session yet", role: "Neutral", mark: null },
  reconnecting: { label: "Reconnecting…", role: "Neutral", mark: "Spinner" },
  missing: { label: "Missing", role: "Attention", mark: "FolderX" },
  "transcript-missing": { label: "Transcript missing", role: "Neutral", mark: null },
  "transcript-unknown": { label: "Transcript not known", role: "Neutral", mark: null },
} as const satisfies Record<string, Status>;
export type StatusName = keyof typeof STATUS;

/**
 * A Session's one state: its ending once it no longer runs, Stopped before the state has it;
 * while it runs, Waiting, then the Bell, then Finished, then Working, then Your turn.
 */
export function statusOf(session: Session | undefined): StatusName {
  if (session?.state !== "running")
    return session?.ending?.kind === "closed" ? "closed" : (session?.state ?? "stopped");
  if (session.attention) return session.attention;
  if (session.finished) return "finished";
  return isWorking(session) ? "working" : "your-turn";
}

/**
 * The running Sessions not Finished, and those of them not at work, the Owner's turn, Waiting
 * and the Bell included (GLOSSARY): the one rule Home's tile and its landing share.
 */
export function openSessions(sessions: readonly Session[]) {
  const open = sessions.filter(({ state, finished }) => state === "running" && !finished);
  return { open, turns: open.filter((session) => !isWorking(session)) };
}

/**
 * Home's Sessions tile (ticket 839): the running Sessions at work, of those not Finished, what
 * that means now and its status word (ticket 851).
 */
export function workingTally(sessions: readonly Session[]) {
  const { open, turns } = openSessions(sessions);
  const rest = turns.length;
  const working = open.length - rest;
  const words = working ? "All at work" : "Nothing at work";
  // Its status word (ticket 851): the state it counts, from 2.2's set.
  const status = working ? "Working" : rest ? "Your turn" : "None running";
  return {
    working,
    of: open.length,
    words: rest ? `Your turn on ${rest}` : words,
    status,
  };
}
