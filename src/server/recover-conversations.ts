import { existsSync } from "node:fs";
import type {
  ConversationEnding,
  RecoveredConversation,
  Session,
} from "../shared/api.ts";
import type { TranscriptPage } from "../shared/transcript.ts";
import type { ConversationRow } from "./store.ts";
import { readTranscriptPage } from "./transcript.ts";

/**
 * Recover's conversations side (ticket 267): what each past conversation said last and how it
 * came to an end, so the Owner can tell them apart before carrying on in one, and a page of a
 * past conversation's Transcript to read it by. The git side is `recover.ts`.
 */

/** About two lines of a phone's row. */
export const EXCERPT_LENGTH = 200;

/** Whether a reported transcript file is still on disk; unknown when none was reported. */
export function transcriptState(path: string): RecoveredConversation["transcript"] {
  if (path === "") return "unknown";
  return existsSync(path) ? "on-disk" : "missing";
}

/**
 * The conversation in `row` as Recover lists it. `session` is the Session that last ran it, as
 * the board sees it, and `current` that Session's conversation now.
 */
export async function recoveredConversation(
  row: ConversationRow,
  session: Session | undefined,
  current: string | undefined,
): Promise<RecoveredConversation> {
  const transcript = transcriptState(row.transcript);
  return {
    conversationId: row.conversationId,
    sessionId: row.sessionId,
    stage: row.stage,
    model: row.launch.model,
    seenAt: row.seenAt,
    transcript,
    lastReply: transcript === "on-disk" ? await lastReply(row.transcript) : null,
    ended: endingOf(row.conversationId, session, current),
  };
}

/**
 * Cleared when its Session went on in another conversation; otherwise its Session's ending,
 * null while that Session runs in it. A Session the board no longer holds counts as Stopped.
 */
function endingOf(
  conversationId: string,
  session: Session | undefined,
  current: string | undefined,
): ConversationEnding | null {
  if (current !== undefined && current !== conversationId) return { kind: "cleared" };
  if (!session) return { kind: "stopped" };
  return session.ending;
}

/** The start of the last reply on the Transcript's latest page, as plain words; null if none. */
async function lastReply(path: string): Promise<string | null> {
  const page = await readTranscriptPage(path);
  if (page.status !== "ok") return null;
  const items = page.turns.flatMap((turn) => turn.items);
  for (let at = items.length - 1; at >= 0; at--) {
    const item = items[at];
    if (item?.kind === "reply") return excerpt(item.text);
  }
  return null;
}

/**
 * Markdown as plain words on one line, cut on a word to at most `EXCERPT_LENGTH` characters,
 * ending in an ellipsis when cut. Fences, heading and list marks, emphasis and link targets go;
 * the words, code included, stay. Text that looks like HTML stays text.
 */
export function excerpt(markdown: string): string {
  const words = markdown
    .split("\n")
    .filter((line) => !/^\s*(```|~~~)/.test(line))
    .map((line) => line.replace(/^\s*(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/, ""))
    .join(" ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (words.length <= EXCERPT_LENGTH) return words;
  const cut = words.slice(0, EXCERPT_LENGTH - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/**
 * A page of a past conversation's Transcript, the latest or the one `before` a cursor. A file
 * that isn't there can't be read: unlike a running Session's, a past conversation's missing file
 * is one that went, not one Claude Code hasn't written yet.
 */
export async function pastTranscriptPage(
  path: string,
  before?: string,
): Promise<TranscriptPage> {
  if (transcriptState(path) !== "on-disk") return { status: "unreadable" };
  return readTranscriptPage(path, before);
}
