import { useCallback, useEffect, useRef, useState } from "react";
import type { TranscriptPage, TranscriptTurn } from "../../src/shared/transcript.ts";
import { api, onTranscriptChange } from "./api";

/**
 * Where a Reading view's turns come from: a page of them, the latest or the one `before` a
 * cursor, and, for a Session's conversation, which grows, the turns `since` a cursor and word
 * that it changed (ticket 143). A past conversation, read from Recover, doesn't grow (ticket 267).
 */
export interface TranscriptSource {
  page: (before?: string) => Promise<TranscriptPage>;
  live?: {
    since: (cursor: string) => Promise<TranscriptPage>;
    /** Calls `heard` each time the Transcript changes; returns how to stop. */
    onChange: (heard: () => void) => () => void;
  };
}

/** A Session's conversation, live. */
export function sessionTranscript(sessionId: string): TranscriptSource {
  return {
    page: (before) => api.transcript(sessionId, before),
    live: {
      since: (cursor) => api.transcriptSince(sessionId, cursor),
      onChange: (heard) => onTranscriptChange(sessionId, heard),
    },
  };
}

/**
 * The turns a Reading view has fetched (ticket 142): the latest page as it opens,
 * then each page before it as the Owner scrolls up, back to the conversation's first turn.
 * Ported from k-bench's Transcript, which learned it first. It follows the conversation live
 * (ticket 143): each time the server says the Transcript changed, the turns since the latest
 * page's start replace that page's, so a turn being written grows where it is and new ones
 * land below; when Claude Code has moved to another conversation, its latest page replaces
 * them all.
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
  /** Asks for the latest page again, after it didn't load (ticket 184). */
  retry: () => void;
}

interface Fetched {
  status: TranscriptPages["status"];
  turns: TranscriptTurn[];
  older: number;
  reloads: number;
  before: string | null;
  earlier: TranscriptPages["earlier"];
  /** The cursor that asks for the latest page's turns again, and any after them. */
  since: string | null;
}

const LOADING: Fetched = {
  status: "loading",
  turns: [],
  older: 0,
  reloads: 0,
  before: null,
  earlier: "idle",
  since: null,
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
  return {
    ...LOADING,
    reloads,
    status: "ok",
    turns: page.turns,
    before: page.before,
    since: page.since,
  };
}

export function useTranscriptPages(source: TranscriptSource): TranscriptPages {
  const [fetched, setFetched] = useState<Fetched>(LOADING);
  // Which fetch of the latest page the turns come from: a new Session or a reload moves it
  // on, and an answer for an older one is dropped.
  const generation = useRef(0);
  // The cursor whose page is on its way, so each is asked for once.
  const fetching = useRef<string | null>(null);
  // What following the conversation live needs between renders: the latest page's `since`,
  // how many reloads there have been, whether a fetch of the latest turns is on its way, and
  // whether the Transcript changed again meanwhile, which asks once more when it lands.
  const live = useRef({
    since: null as string | null,
    reloads: 0,
    busy: false,
    again: false,
  });
  live.current.since = fetched.since;
  live.current.reloads = fetched.reloads;
  // The latest refresh, which a fetch that lands calls when the Transcript changed meanwhile.
  const refreshNow = useRef(() => {});

  /** Fetches the latest page, which replaces whatever was shown. */
  const fetchLatest = useCallback(
    (reloads: number) => {
      const mine = ++generation.current;
      fetching.current = null;
      live.current.busy = true;
      const show = (page: TranscriptPage | undefined) => {
        if (generation.current !== mine) return;
        const shown = latest(page, reloads);
        Object.assign(live.current, { busy: false, since: shown.since, reloads });
        setFetched(shown);
        if (live.current.again) queueMicrotask(() => refreshNow.current());
      };
      source.page().then(show, () => show(undefined));
    },
    [source],
  );

  /**
   * Brings the latest turns up to date: the turns since the latest page's start replace that
   * page's. With nothing to merge into, the latest page is fetched instead, and a conversation
   * Claude Code has left for another is reloaded at its latest page.
   */
  const refresh = useCallback(() => {
    const now = live.current;
    const follow = source.live;
    if (!follow) return;
    if (now.busy) {
      now.again = true;
      return;
    }
    now.again = false;
    if (now.since === null) {
      fetchLatest(now.reloads);
      return;
    }
    const mine = generation.current;
    now.busy = true;
    const merge = (page: TranscriptPage | undefined) => {
      if (generation.current !== mine) return;
      now.busy = false;
      if (page?.status === "changed") {
        fetchLatest(now.reloads + 1);
        return;
      }
      // Not reached: the turns stay, and the next change asks again.
      if (page?.status === "ok") {
        now.since = page.since;
        setFetched((shown) => ({
          ...shown,
          turns: [...shown.turns.slice(0, shown.older), ...page.turns],
          since: page.since,
        }));
      } else if (page !== undefined) {
        now.since = null;
        setFetched((shown) => latest(page, shown.reloads));
      }
      if (now.again) queueMicrotask(() => refreshNow.current());
    };
    follow.since(now.since).then(merge, () => merge(undefined));
  }, [source, fetchLatest]);
  refreshNow.current = refresh;

  useEffect(() => {
    setFetched(LOADING);
    live.current.again = false;
    fetchLatest(0);
    return () => {
      generation.current++;
    };
  }, [fetchLatest]);

  useEffect(() => source.live?.onChange(() => refreshNow.current()), [source]);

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
    source.page(before).then(add, () => add(undefined));
  }, [source, before, reloads, fetchLatest]);

  const retry = useCallback(() => {
    setFetched((shown) => ({ ...LOADING, reloads: shown.reloads }));
    fetchLatest(live.current.reloads);
  }, [fetchLatest]);

  return {
    status: fetched.status,
    turns: fetched.turns,
    older: fetched.older,
    reloads: fetched.reloads,
    atStart: fetched.before === null,
    earlier: fetched.earlier,
    loadEarlier,
    retry,
  };
}
