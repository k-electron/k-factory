import type { ConversationEnding, Session, SessionEnding } from "../../src/shared/api.ts";
import { useAction } from "./action";
import { timeWords } from "./ago";
import { api } from "./api";
import { openWithPromptTyped } from "./sessionView";

/** Why a Session stopped, in a sentence for its page or its row (ticket 149). */
export function endingWords(ending: SessionEnding): string {
  switch (ending.kind) {
    case "exited":
      if (ending.code !== null) return `Its exit code was ${ending.code}.`;
      if (ending.signal !== null) return `It exited on signal ${ending.signal}.`;
      return "";
    case "stopped":
      return "tmux or the Host went away. Its conversation is kept.";
    case "closed":
      return "It was closed.";
  }
}

/** What a Session whose resume found no conversation says, on its page and its row (ticket 150). */
export const NOT_FOUND_WORDS =
  "Its conversation couldn't be found, so this is a new one.";

/**
 * That k-factory carried a Session on once the plan's limit reset, and when, on its row and in
 * its History (ticket 656).
 */
export function carriedOnAfterLimitWords(at: number, now = Date.now()): string {
  return `Carried on after the plan's limit, ${timeWords(at, now)}`;
}

/**
 * That k-factory carried a Session on by itself after it stopped, and when, on its row and in
 * its History (ADR 0068).
 */
export function carriedOnByItselfWords(at: number, now = Date.now()): string {
  return `Carried on by itself after the Session stopped, ${timeWords(at, now)}`;
}

/** What a Session that kept stopping says once k-factory stops carrying it on (ADR 0068). */
export const GAVE_UP_WORDS =
  "It kept stopping soon after starting, so it wasn't carried on again.";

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
 * one's page in its place in history (ticket 405). `ideaId`, the ended Session's Idea, lets the
 * new page draw its TopBar whole before the state has the new Session, so nothing in it shifts
 * (ticket 427, Storyboard 11).
 */
export function useCarryOn(
  sessionId: string,
  { inPlace = false, ideaId }: { inPlace?: boolean; ideaId?: string | null } = {},
) {
  const { busy, error, run } = useAction();
  const carryOn = () =>
    run(async () => {
      const carried = await api.carryOn(sessionId);
      openWithPromptTyped(carried.sessionId, ideaId ?? undefined, inPlace);
    });
  return { carryOn, busy, error };
}

/**
 * Carry on for Session `sessionId` of Idea `ideaId` once it has been closed, as from another
 * Device (ticket 263): a closed Session can't be carried on itself, so its conversation, found
 * in the Idea's Recover list, goes on in a new Session at the Idea's Stage, as Recover's Carry on
 * does. From the ended Session's own page the new page takes its place in history; `inPlace`
 * false, from the Idea's sheet, leaves the sheet under it, as `useCarryOn` does (ticket 257).
 */
export function useCarryOnClosed(
  ideaId: string | undefined,
  sessionId: string,
  { inPlace = true }: { inPlace?: boolean } = {},
) {
  const { busy, error, run } = useAction();
  const carryOn = () =>
    run(async () => {
      if (!ideaId) throw new Error("This Session has no Idea to carry on in");
      const { conversations } = await api.recover(ideaId);
      const conversation = conversations.find((each) => each.sessionId === sessionId);
      if (!conversation) throw new Error("This Session's conversation couldn't be found");
      const carried = await api.carryOnIn(ideaId, conversation.conversationId);
      openWithPromptTyped(carried.sessionId, inPlace ? undefined : ideaId, inPlace);
    });
  return { carryOn, busy, error };
}
