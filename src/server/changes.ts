/**
 * Tells every open page when the state may have changed, so each Device refetches it and
 * stays current. Mutations announce themselves; a poll catches Sessions that ended on their
 * own, which nothing announces.
 */
import type { HeldSession, TmuxDriver } from "./tmux.ts";

export class Changes {
  private readonly listeners = new Set<() => void>();
  private timer: NodeJS.Timeout | undefined;
  private lastPanes = "";
  private stopped = false;

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(): void {
    for (const listener of this.listeners) listener();
  }

  /**
   * Polls tmux every `intervalMs` and announces a change when a Session starts, exits or
   * closes, or starts or stops needing the Owner (#5). Each poll's Sessions go to `seen` too.
   */
  watchSessions(
    tmux: TmuxDriver,
    intervalMs: number,
    seen: (held: ReadonlyMap<string, HeldSession>) => void = () => {},
  ): void {
    const poll = async () => {
      const held = await tmux.held();
      // A poll still in flight when the server stops finds the store closed.
      if (this.stopped) return;
      seen(held);
      const panes = [...held]
        .map(([id, { state, attention }]) => `${id}:${state}:${attention}`)
        .sort()
        .join(",");
      if (panes !== this.lastPanes) {
        this.lastPanes = panes;
        this.notify();
      }
    };
    void poll();
    this.timer = setInterval(() => void poll(), intervalMs);
  }

  stop(): void {
    this.stopped = true;
    clearInterval(this.timer);
    this.listeners.clear();
  }
}
