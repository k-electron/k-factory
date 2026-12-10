/**
 * Follows a Session's Transcript while some Device reads it (ticket 143), so the Reading view
 * shows new turns as Claude Code writes them. Three things tell of a change: the file's own
 * watch, a nudge from the Session's `UserPromptSubmit` and `Stop` hooks (the file can trail
 * the screen, and a file watch can miss a write), and a new path from its `SessionStart` hook,
 * on `/clear`, `/resume` and compaction. Each is announced, and the Device asks for what
 * changed; nothing here reads the file.
 */
import { watch } from "node:fs";
import { basename, dirname } from "node:path";
import type { HeldSession } from "./tmux.ts";
import { reportedTranscript } from "./transcript.ts";

/** Starts watching the file at `path`, calling `onChange` on each change; returns a stop. */
export type WatchFile = (path: string, onChange: () => void) => () => void;

/**
 * Watches the file's folder rather than the file, so a file Claude Code hasn't written yet,
 * or writes afresh, is still seen. Throws if the folder isn't there yet; a later poll tries
 * again.
 */
export const watchFolderOf: WatchFile = (path, onChange) => {
  const name = basename(path);
  const watcher = watch(dirname(path), { persistent: false }, (_event, changed) => {
    if (changed === null || changed.toString() === name) onChange();
  });
  // A folder that goes away ends the watch; a later poll starts it again if it comes back.
  watcher.on("error", () => watcher.close());
  return () => watcher.close();
};

/**
 * How long announcements of one Session wait to gather: Claude Code writes a turn as a burst
 * of lines, and each Device refetches once for the burst.
 */
const GATHER_MS = 50;

interface Followed {
  /** How many Devices read the Session now. */
  readers: number;
  /** The file being watched, once known: null when the Session reported none to read. */
  path: string | null | undefined;
  /** Stops the file watch, while one runs. */
  unwatch: (() => void) | undefined;
  /** The hooks' nudge count as last seen, once seen. */
  nudges: number | undefined;
  /** An announcement waiting to gather. */
  timer: NodeJS.Timeout | undefined;
}

export class TranscriptWatches {
  private readonly followed = new Map<string, Followed>();
  private readonly announce: (sessionId: string) => void;
  private readonly locate: (sessionId: string) => Promise<string | null | undefined>;
  private readonly watchFile: WatchFile;

  constructor(deps: {
    /** Tells every Device reading the Session that its Transcript changed. */
    announce: (sessionId: string) => void;
    /** The Session's transcript file as its hook last reported it, once checked. */
    locate: (sessionId: string) => Promise<string | null | undefined>;
    watchFile?: WatchFile;
  }) {
    this.announce = deps.announce;
    this.locate = deps.locate;
    this.watchFile = deps.watchFile ?? watchFolderOf;
  }

  /**
   * Follows Session `id`'s Transcript while a Device reads it; the returned function says that
   * Device has stopped reading. The file is watched while any Device reads.
   */
  follow(id: string): () => void {
    let followed = this.followed.get(id);
    if (followed) {
      followed.readers++;
    } else {
      const created: Followed = {
        readers: 1,
        path: undefined,
        unwatch: undefined,
        nudges: undefined,
        timer: undefined,
      };
      followed = created;
      this.followed.set(id, created);
      void this.locate(id).then(
        (path) => {
          if (this.followed.get(id) === created && created.path === undefined) {
            this.point(id, created, path ?? null);
          }
        },
        () => {},
      );
    }
    const mine = followed;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (--mine.readers > 0) return;
      this.end(mine);
      if (this.followed.get(id) === mine) this.followed.delete(id);
    };
  }

  /**
   * What the poll read of the Sessions tmux holds: for each Session a Device reads, a new
   * reported path moves the watch to it, and a new nudge from its hooks is announced.
   */
  seen(held: ReadonlyMap<string, HeldSession>): void {
    for (const [id, followed] of this.followed) {
      const session = held.get(id);
      if (!session) continue;
      const nudged = followed.nudges !== undefined && followed.nudges !== session.nudges;
      followed.nudges = session.nudges;
      const path = reportedTranscript(session);
      if (path !== followed.path || (path !== null && !followed.unwatch)) {
        this.point(id, followed, path);
      } else if (nudged) {
        this.gather(id, followed);
      }
    }
  }

  /** Stops every watch, as the server stops. */
  stop(): void {
    for (const followed of this.followed.values()) this.end(followed);
    this.followed.clear();
  }

  /**
   * Watches `path` for Session `id`, in place of what was watched, and announces it: the
   * conversation may be another one, or the file may have been written while unwatched.
   */
  private point(id: string, followed: Followed, path: string | null): void {
    const moved = followed.path !== undefined && path !== followed.path;
    followed.unwatch?.();
    followed.unwatch = undefined;
    followed.path = path;
    if (path !== null) {
      try {
        followed.unwatch = this.watchFile(path, () => this.gather(id, followed));
      } catch {
        // Its folder isn't there yet: the next poll tries again.
        if (!moved) return;
      }
    }
    if (moved || followed.unwatch) this.gather(id, followed);
  }

  /** Announces a change to Session `id`'s Transcript once the burst it is part of is over. */
  private gather(id: string, followed: Followed): void {
    if (followed.timer || followed.readers === 0) return;
    followed.timer = setTimeout(() => {
      followed.timer = undefined;
      if (followed.readers > 0) this.announce(id);
    }, GATHER_MS);
  }

  private end(followed: Followed): void {
    followed.unwatch?.();
    followed.unwatch = undefined;
    clearTimeout(followed.timer);
    followed.timer = undefined;
  }
}
