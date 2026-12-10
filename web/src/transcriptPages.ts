import { useCallback, useEffect, useRef, useState } from "react";
import type { TranscriptPage, TranscriptTurn } from "../../src/shared/transcript.ts";
import { api } from "./api";

/**
 * The turns a Session's Reading view has fetched (ticket 142): the latest page as it opens,
 * then each page before it as the Owner scrolls up, back to the conversation's first turn.
 * Ported from k-bench's Transcript, which learned it first.
 */
export interface TranscriptPages {
  /**
   * `ok` once there are turns to show (none, before the first message), `loading` before
   * then, `failed` when the Host couldn't be asked, or why the server had no turns to give.
   */
  status: "loading" | "failed" | Exclude<TranscriptPage["status"], "changed">;
  /** The turns fetched so far, oldest first. */
  turns: TranscriptTurn[];
  /**
   * How many of `turns` came from pages before the latest one. A turn's place counted from
   * the latest page's first turn never changes as older ones are added above it.
   */
  older: number;
  /**
   * How many times the latest page was fetched afresh, because the conversation changed
   * under a cursor. The turns are then another conversation's, or a changed one's.
   */
  reloads: number;
  /** Whether the turns reach back to the conversation's start. */
  atStart: boolean;
  /** The page before the turns: not asked for, on its way, or it didn't load. */
  earlier: "idle" | "loading" | "failed";
  /** Fetches the page before the turns and adds it above, unless it is on its way already. */
  loadEarlier: () => void;
}

interface Fetched {
  status: TranscriptPages["status"];
  turns: TranscriptTurn[];
  older: number;
  reloads: number;
  before: string | null;
  earlier: TranscriptPages["earlier"];
}

const LOADING: Fetched = {
  status: "loading",
  turns: [],
  older: 0,
  reloads: 0,
  before: null,
  earlier: "idle",
};

/** What the latest page the server answered, or the Host not answering, leaves to show. */
function latest(page: TranscriptPage | undefined, reloads: number): Fetched {
  if (page === undefined) return { ...LOADING, reloads, status: "failed" };
  if (page.status !== "ok") {
    // The latest page has no cursor, so it is never `changed`; were it, it can't be read.
    return {
      ...LOADING,
      reloads,
      status: page.status === "changed" ? "unreadable" : page.status,
    };
  }
  return { ...LOADING, reloads, status: "ok", turns: page.turns, before: page.before };
}

export function useTranscriptPages(sessionId: string): TranscriptPages {
  const [fetched, setFetched] = useState<Fetched>(LOADING);
  // Which fetch of the latest page the turns come from: a new Session or a reload moves it
  // on, and an answer for an older one is dropped.
  const generation = useRef(0);
  // The cursor whose page is on its way, so each is asked for once.
  const fetching = useRef<string | null>(null);

  /** Fetches the latest page, which replaces whatever was shown. */
  const fetchLatest = useCallback(
    (reloads: number) => {
      const mine = ++generation.current;
      fetching.current = null;
      const show = (page: TranscriptPage | undefined) => {
        if (generation.current === mine) setFetched(latest(page, reloads));
      };
      api.transcript(sessionId).then(show, () => show(undefined));
    },
    [sessionId],
  );

  useEffect(() => {
    setFetched(LOADING);
    fetchLatest(0);
    return () => {
      generation.current++;
    };
  }, [fetchLatest]);

  const { before, reloads } = fetched;
  const loadEarlier = useCallback(() => {
    if (before === null || fetching.current === before) return;
    fetching.current = before;
    const mine = generation.current;
    setFetched((now) => ({ ...now, earlier: "loading" }));
    const add = (page: TranscriptPage | undefined) => {
      if (generation.current !== mine) return;
      fetching.current = null;
      if (page?.status === "changed") {
        // The conversation changed under the cursor (a `/clear`, a `/resume`, a file that
        // shrank): the latest page of the one Claude Code is on replaces the turns.
        fetchLatest(reloads + 1);
        return;
      }
      setFetched((now) => {
        // Not reached: the turns stay, and Try again asks again.
        if (page === undefined) return { ...now, earlier: "failed" };
        if (page.status !== "ok") return latest(page, now.reloads);
        return {
          ...now,
          turns: [...page.turns, ...now.turns],
          older: now.older + page.turns.length,
          before: page.before,
          earlier: "idle",
        };
      });
    };
    api.transcript(sessionId, before).then(add, () => add(undefined));
  }, [sessionId, before, reloads, fetchLatest]);

  return {
    status: fetched.status,
    turns: fetched.turns,
    older: fetched.older,
    reloads: fetched.reloads,
    atStart: fetched.before === null,
    earlier: fetched.earlier,
    loadEarlier,
  };
}
