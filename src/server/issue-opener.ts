/**
 * Opens each Idea's Issue (#86, ADR-0011): when the Idea is added, and again on its next Move
 * onto the Pipeline if that failed. One Idea's Issue opens once at a time, so a Move made while
 * it opens waits for it rather than opening another.
 */
import { isFolder } from "./folders.ts";
import type { GitHub, IssueOutcome } from "./github.ts";
import { NotFound, type Store } from "./store.ts";

export class IssueOpener {
  private readonly store: Store;
  private readonly github: GitHub;
  private readonly changed: () => void;
  /** Issues being opened, by Idea. */
  private readonly opening = new Map<string, Promise<void>>();

  /** `changed` is called whenever an Idea gets its Issue, or the reason it has none. */
  constructor(store: Store, github: GitHub, changed: () => void = () => {}) {
    this.store = store;
    this.github = github;
    this.changed = changed;
  }

  /** Opens the Idea's Issue unless it has one, or waits for the one already being opened. */
  open(ideaId: string): Promise<void> {
    const pending = this.opening.get(ideaId);
    if (pending) return pending;
    if (this.store.idea(ideaId).issue !== "") return Promise.resolve();
    const opening = this.openNow(ideaId).finally(() => this.opening.delete(ideaId));
    this.opening.set(ideaId, opening);
    return opening;
  }

  /** Resolves once every Issue being opened now has opened or failed, or after `deadlineMs`. */
  async settled(deadlineMs: number): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    const deadline = new Promise<void>((done) => {
      timer = setTimeout(done, deadlineMs);
    });
    await Promise.race([Promise.allSettled([...this.opening.values()]), deadline]);
    clearTimeout(timer);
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
    try {
      if (this.store.idea(ideaId).issue !== "") return;
    } catch (error) {
      if (error instanceof NotFound) return;
      throw error;
    }
    this.store.setIssue(ideaId, outcome);
    this.changed();
  }
}
