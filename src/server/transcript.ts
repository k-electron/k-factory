import { type FileHandle, open } from "node:fs/promises";
import { basename, isAbsolute } from "node:path";
import type { TranscriptPage } from "../shared/transcript.ts";
import { isTurnStart, turnsOf } from "./transcript-entries.ts";

/*
 * The Transcript reader: the one place in k-factory that knows Claude Code's transcript
 * files. Nothing else parses them. Ported from k-bench, which learned the format first. It
 * reads a page of turns backwards from the end of the file, or from a cursor (the pager at
 * the end of this file), and turns Claude Code's entries into k-factory's own items
 * (`transcript-entries.ts`).
 */

/** The conversation a transcript file at `path` holds: Claude Code names it for it. */
function conversationOf(path: string): string {
  return basename(path, ".jsonl");
}

/** About how many turns a page holds. */
const TURNS_PER_PAGE = 20;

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

// --- The pager: whole lines read backwards from a point in a transcript file ---

/** How much of a transcript file is read at a time, backwards. */
const CHUNK_BYTES = 64 * 1024;

const NEWLINE = 0x0a;

/** Whole lines read back from a point in a transcript file. */
interface PagedLines {
  /** The lines, oldest first, without their newlines. Blank lines are left out. */
  lines: string[];
  /** Where the first of them starts in the file, in bytes: 0 when they reach its start. */
  start: number;
}

/**
 * Reads whole lines of `file` backwards from the byte offset `end` (just after a newline, or
 * the file's size) until they hold `turnsWanted` turn starts (lines `isTurnStart` accepts),
 * or the file's start. The lines start at the last turn start found, or at the file's start.
 *
 * It reads `CHUNK_BYTES` at a time, so a long conversation costs what a short one does to
 * open, and a line longer than a chunk, as some of Claude Code's bookkeeping lines are, is
 * joined across chunks. A last line with no newline is one Claude Code is still writing, and
 * is left out.
 */
async function readLinesBackward(
  file: FileHandle,
  end: number,
  isTurnStart: (line: string) => boolean,
  turnsWanted: number,
): Promise<PagedLines> {
  const lines: string[] = [];
  let turns = 0;
  /** Takes the line in `bytes` (with its newline); true once there are enough turns. */
  const take = (bytes: Buffer): boolean => {
    const line = bytes.toString("utf8").replace(/\n$/, "");
    if (line.trim() === "") return false;
    lines.push(line);
    return isTurnStart(line) && ++turns >= turnsWanted;
  };
  const done = (start: number): PagedLines => ({ lines: lines.reverse(), start });

  // The bytes read but not yet taken, which end at the end of the line being joined: the
  // rest of each chunk read so far, oldest first.
  let pending: Buffer[] = [];
  // Whether a newline has been seen, so `pending` ends a whole line, not one being written.
  let whole = false;
  let position = end;
  while (position > 0) {
    const size = Math.min(CHUNK_BYTES, position);
    position -= size;
    const chunk = Buffer.alloc(size);
    await file.read(chunk, 0, size, position);
    // chunk[0, unread) is not yet part of a line taken or dropped.
    let unread = size;
    for (let i = size - 1; i >= 0; i--) {
      if (chunk[i] !== NEWLINE) continue;
      // The newline at i ends the line before; the line after it starts at i + 1.
      if (whole && take(Buffer.concat([chunk.subarray(i + 1, unread), ...pending]))) {
        return done(position + i + 1);
      }
      whole = true;
      pending = [];
      unread = i + 1;
    }
    if (whole) pending.unshift(chunk.subarray(0, unread));
  }
  if (whole && pending.length > 0) take(Buffer.concat(pending));
  return done(0);
}
