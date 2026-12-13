import type { ConversationEnding, Session, SessionEnding } from "../../src/shared/api.ts";
import { useAction } from "./action";
import { api } from "./api";
import { openWithPromptTyped } from "./sessionView";

/** Why a Session stopped, in a sentence for its page or its row (ticket 149). */
export function endingWords(ending: SessionEnding): string {
  switch (ending.kind) {
    case "exited":
      if (ending.code !== null) return `Its exit code was ${ending.code}.`;
      if (ending.signal !== null) return `It was ended by signal ${ending.signal}.`;
      return "";
    case "stopped":
      return "tmux or the Host went away, so its terminal is gone. Its conversation is kept.";
    case "closed":
      return "It was closed.";
  }
}

/** What a Session whose resume found no conversation says, on its page and its row (ticket 150). */
export const NOT_FOUND_WORDS =
  "Its conversation couldn't be found, so this is a new one.";

/** Whether a Session can be carried on: it stopped by itself and nobody closed it (ticket 149). */
export const canCarryOn = (ending: SessionEnding | null): boolean =>
  ending?.kind === "exited" || ending?.kind === "stopped";

const STATE_LABELS: Record<Session["state"], string> = {
  running: "Running",
  exited: "Exited",
  stopped: "Stopped",
};

/** A Session's label in the History: a stopped one that was closed reads Closed (ticket 149). */
export const sessionLabel = (session: Session | undefined): string =>
  session?.ending?.kind === "closed"
    ? "Closed"
    : STATE_LABELS[session?.state ?? "stopped"];

/**
 * How a past conversation came to an end, in a word or a few, as Recover shows it on its row
 * (ticket 267): the Session words of the History, a non-zero exit with its code, and Cleared for
 * one its Session went on from.
 */
export function conversationEndLabel(ended: ConversationEnding | null): string {
  if (ended === null) return STATE_LABELS.running;
  switch (ended.kind) {
    case "cleared":
      return "Cleared";
    case "closed":
      return "Closed";
    case "stopped":
      return STATE_LABELS.stopped;
    case "exited":
      if (ended.code !== null && ended.code !== 0)
        return `Exited with code ${ended.code}`;
      if (ended.signal !== null) return `Exited on signal ${ended.signal}`;
      return STATE_LABELS.exited;
  }
}

/**
 * Carry on for Session `sessionId`: opens the new Session's terminal, or keeps the server's
 * reason it could not (ticket 149). `inPlace`, from the ended Session's own page, puts the new
 * one's page in its place in history (ticket 405).
 */
export function useCarryOn(sessionId: string, { inPlace = false } = {}) {
  const { busy, error, run } = useAction();
  const carryOn = () =>
    run(async () => {
      const carried = await api.carryOn(sessionId);
      openWithPromptTyped(carried.sessionId, undefined, inPlace);
    });
  return { carryOn, busy, error };
}
