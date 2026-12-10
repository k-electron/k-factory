/**
 * Opens each Idea's Issue (#86, ADR-0011): when the Idea is added, and again on its next Move
 * onto the Pipeline if that failed. One Idea's Issue opens once at a time, so a Move made while
 * it opens waits for it rather than opening another.
 */
import { isFolder } from "./folders.ts";
import type { GitHub, IssueOutcome } from "./github.ts";
import type { InFlight } from "./in-flight.ts";
import { NotFound, type Store } from "./store.ts";

export class IssueOpener {
  private readonly store: Store;
  private readonly github: GitHub;
  private readonly changed: () => void;
  private readonly inFlight: InFlight;
  /** Issues being opened, by Idea. */
  private readonly opening = new Map<string, Promise<void>>();

  /**
   * `changed` is called whenever an Idea gets its Issue, or the reason it has none; `inFlight`
   * counts each open, so stopping the server waits for it.
   */
  constructor(store: Store, github: GitHub, changed: () => void, inFlight: InFlight) {
    this.store = store;
    this.github = github;
    this.changed = changed;
    this.inFlight = inFlight;
  }

  /** Opens the Idea's Issue unless it has one, or waits for the one already being opened. */
  open(ideaId: string): Promise<void> {
    const pending = this.opening.get(ideaId);
    if (pending) return pending;
    if (this.hasIssue(ideaId)) return Promise.resolve();
    const opening = this.openNow(ideaId).finally(() => this.opening.delete(ideaId));
    this.opening.set(ideaId, opening);
    return this.inFlight.track(opening);
  }

  /**
   * Opens the Idea's Issue, or keeps why it couldn't. An Issue the Owner typed in meanwhile
   * stays, and an Idea removed meanwhile is left gone.
   */
  private async openNow(ideaId: string): Promise<void> {
    const idea = this.store.idea(ideaId);
    const { folder } = this.store.workspace(idea.workspaceId);
    const outcome: IssueOutcome = isFolder(folder)
      ? await this.github.openIdeaIssue(folder, idea.title, idea.notes)
      : { error: "The Workspace's folder is missing" };
    if (this.hasIssue(ideaId)) return;
    this.store.setIssue(ideaId, outcome);
    this.changed();
  }

  /** Whether the Idea has its Issue, counting a removed Idea as needing none. */
  private hasIssue(ideaId: string): boolean {
    try {
      return this.store.idea(ideaId).issue !== "";
    } catch (error) {
      if (error instanceof NotFound) return true;
      throw error;
    }
  }
}
