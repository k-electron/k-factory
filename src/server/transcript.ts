import { type FileHandle, open } from "node:fs/promises";
import { basename, isAbsolute } from "node:path";
import type { TranscriptPage } from "../shared/transcript.ts";
import { isTurnStart, turnsOf } from "./transcript-entries.ts";
import { NEWLINE, readLinesBackward } from "./transcript-pager.ts";

/*
 * The Transcript reader: the one place in k-factory that knows Claude Code's transcript
 * files. Nothing else parses them. Ported from k-bench, which learned the format first. It
 * reads a page of turns backwards from the end of the file, or from a cursor
 * (`transcript-pager.ts`), and turns Claude Code's entries into k-factory's own items
 * (`transcript-entries.ts`).
 */

/** The conversation a transcript file at `path` holds: Claude Code names it for it. */
function conversationOf(path: string): string {
  return basename(path, ".jsonl");
}

/** About how many turns a page holds. */
export const TURNS_PER_PAGE = 20;

/**
 * A cursor is where a page starts in its conversation's file, which Claude Code only ever
 * appends to, so it keeps pointing at the same turn. It names the conversation too, so a
 * cursor from before a `/clear` is never read against the new conversation's file.
 */
function cursorFor(path: string, offset: number): string {
  return `${conversationOf(path)}:${offset}`;
}

/**
 * The offset a cursor holds for the file at `path`, or undefined if it isn't one for it. A
 * `before` cursor never holds 0, since no page comes before the file's start; a `since` one
 * does, for a conversation that fits on one page.
 */
function offsetOf(path: string, cursor: string, least = 1): number | undefined {
  const at = cursor.lastIndexOf(":");
  if (cursor.slice(0, at) !== conversationOf(path)) return undefined;
  const offset = Number(cursor.slice(at + 1));
  return Number.isSafeInteger(offset) && offset >= least ? offset : undefined;
}

/**
 * A page of the Transcript in the file at `path`: the latest, or with `before`, a cursor a
 * page answered, the one before that page. A file that isn't there is a conversation with no
 * messages yet, since Claude Code writes the file only once the first one is sent. A cursor
 * the file no longer reaches (it shrank, was replaced, or the conversation is another one)
 * answers `changed`, and any other failure to read it `unreadable`, never an error.
 */
export async function readTranscriptPage(
  path: string,
  before?: string,
): Promise<TranscriptPage> {
  const end = before === undefined ? undefined : offsetOf(path, before);
  if (before !== undefined && end === undefined) return { status: "changed" };
  let file: FileHandle;
  try {
    file = await open(path, "r");
  } catch (error) {
    if (end !== undefined) return { status: "changed" };
    return (error as NodeJS.ErrnoException).code === "ENOENT"
      ? { status: "ok", turns: [], before: null, since: cursorFor(path, 0) }
      : { status: "unreadable" };
  }
  try {
    const { size } = await file.stat();
    if (end !== undefined && !(await endsALine(file, end, size))) {
      return { status: "changed" };
    }
    const { lines, start } = await readLinesBackward(
      file,
      end ?? size,
      isTurnStart,
      TURNS_PER_PAGE,
    );
    return pageFrom(path, start, lines);
  } catch {
    return { status: "unreadable" };
  } finally {
    await file.close();
  }
}

/** The page of the lines read from `start` in the file at `path`. */
function pageFrom(path: string, start: number, lines: string[]): TranscriptPage {
  return {
    status: "ok",
    turns: turnsOf(lines),
    before: start > 0 ? cursorFor(path, start) : null,
    since: cursorFor(path, start),
  };
}

/**
 * The turns in the file at `path` from a `since` cursor a page answered to its end: that page's
 * turns as they are now, and every turn written after them (ticket 143). The Reading view
 * puts them in place of that page's, so a turn still being written grows where it is. A cursor
 * the file no longer reaches answers `changed`, as with `before`.
 */
export async function readTranscriptSince(
  path: string,
  since: string,
): Promise<TranscriptPage> {
  const start = offsetOf(path, since, 0);
  if (start === undefined) return { status: "changed" };
  let file: FileHandle;
  try {
    file = await open(path, "r");
  } catch (error) {
    if (start > 0) return { status: "changed" };
    return (error as NodeJS.ErrnoException).code === "ENOENT"
      ? pageFrom(path, 0, [])
      : { status: "unreadable" };
  }
  try {
    const { size } = await file.stat();
    if (start > 0 && !(await endsALine(file, start, size))) return { status: "changed" };
    const bytes = Buffer.alloc(size - start);
    await file.read(bytes, 0, bytes.length, start);
    // Whole lines only: a last line with no newline is one Claude Code is still writing.
    const whole = bytes.subarray(0, bytes.lastIndexOf(NEWLINE) + 1);
    const lines = whole
      .toString("utf8")
      .split("\n")
      .filter((line) => line.trim() !== "");
    return pageFrom(path, start, lines);
  } catch {
    return { status: "unreadable" };
  } finally {
    await file.close();
  }
}

/** Whether `offset` is in a file of `size` bytes, just after one of its newlines. */
async function endsALine(
  file: FileHandle,
  offset: number,
  size: number,
): Promise<boolean> {
  if (offset > size) return false;
  const byte = Buffer.alloc(1);
  await file.read(byte, 0, 1, offset - 1);
  return byte[0] === NEWLINE;
}

/**
 * What a Session's SessionStart hook last reported: its conversation and the transcript file
 * Claude Code keeps it in, both unchecked. The hook takes them from its JSON stdin with `sed`,
 * so a path holding an escaped character (a quote or a backslash) arrives mangled and is
 * refused below; Claude Code's own folders never hold one.
 */
export type ReportedConversation = { conversation: string; transcript: string };

/** A conversation id as Claude Code makes them. Anything else a hook reports is ignored. */
const CONVERSATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether a hook reported a conversation id, rather than nothing or something else. */
export function isConversationId(reported: string): boolean {
  return CONVERSATION_ID.test(reported);
}

/**
 * The transcript file a Session's hook reported, or null unless it is an absolute path named
 * for the conversation it reported, `<conversation>.jsonl`, as k-bench checks. Claude Code
 * chooses the folder (`CLAUDE_CONFIG_DIR` moves it), so k-factory never builds the path.
 */
export function reportedTranscript(reported: ReportedConversation): string | null {
  const { conversation, transcript } = reported;
  return isConversationId(conversation) &&
    isAbsolute(transcript) &&
    basename(transcript) === `${conversation}.jsonl`
    ? transcript
    : null;
}
