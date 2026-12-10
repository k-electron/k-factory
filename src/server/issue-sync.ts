/**
 * Keeps each Idea's GitHub Issue in step with where the Idea is and what it says. The Issue
 * opens when the Idea is added, and again on its next Move onto the Pipeline if that failed
 * (#86, ADR-0011). Then each change is written through (#87, ADR 0012): a Move or Finish sets
 * the Issue's `stage:` label and whether it is open, and a title or notes edit sets its title or
 * body. Only the part that changed is written, so what an agent put on the Issue stays.
 *
 * Writes run behind the answer, like the open. One Idea's writes run one at a time, in order,
 * after its Issue has opened. An Idea with no Issue, such as one in a Workspace with no GitHub
 * repo, writes nothing.
 */

import type { Idea } from "../shared/api.ts";
import { isFolder } from "./folders.ts";
import {
  type GitHub,
  type IssueOutcome,
  type IssuePlace,
  type IssueRef,
  issueNumber,
  stageLabel,
  type WriteOutcome,
} from "./github.ts";
import type { InFlight } from "./in-flight.ts";
import { NotFound, type Store } from "./store.ts";

/** A change to an Idea's text, as its Issue's title and body. */
export interface IssueText {
  title?: string;
  body?: string;
}

export class IssueSync {
  private readonly store: Store;
  private readonly github: GitHub;
  private readonly changed: () => void;
  private readonly inFlight: InFlight;
  /** Issues being opened, by Idea. */
  private readonly opening = new Map<string, Promise<void>>();
  /** The last write queued, by Idea. */
  private readonly writing = new Map<string, Promise<void>>();

  /**
   * `changed` is called whenever an Idea gets its Issue, or the reason it has none; `inFlight`
   * counts each open and write, so stopping the server waits for them.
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

  /** Shows on the Idea's Issue where the Idea is now: its Stage, the Idea queue, or Done. */
  place(ideaId: string): Promise<void> {
    return this.write(ideaId, (issue, idea) => {
      const place: IssuePlace = {
        stage: idea.stageId ? stageLabel(this.store.stage(idea.stageId).name) : null,
        done: idea.doneAt !== null,
      };
      return this.github.placeIssue(issue, place);
    });
  }

  /** Shows a renamed Stage on the Issue of each Idea at it. */
  async placeAt(stageId: string): Promise<void> {
    const ideas = this.store.ideas().filter((idea) => idea.stageId === stageId);
    await Promise.all(ideas.map((idea) => this.place(idea.id)));
  }

  /** Sets the Idea's Issue's title or body, whichever `text` gives. */
  editText(ideaId: string, text: IssueText): Promise<void> {
    return this.write(ideaId, (issue) => this.github.editIssueText(issue, text));
  }

  /**
   * Queues a write to the Idea's Issue after its open and its earlier writes. The Idea is read
   * when the write runs, so it writes what the Idea is by then, to the Issue it has by then.
   * The returned promise never rejects: a write that fails is logged, and trying it again is
   * #89's.
   */
  private write(
    ideaId: string,
    send: (issue: IssueRef, idea: Idea) => Promise<WriteOutcome>,
  ): Promise<void> {
    const before = Promise.all([this.opening.get(ideaId), this.writing.get(ideaId)]);
    const written = before
      .then(async () => {
        const idea = this.findIdea(ideaId);
        const issue = idea && this.issueOf(idea);
        const failed = issue && (await send(issue, idea));
        if (failed) console.error(`Issue for Idea ${ideaId}: ${failed.error}`);
      })
      .catch((error) => console.error(error))
      .finally(() => {
        if (this.writing.get(ideaId) === written) this.writing.delete(ideaId);
      });
    this.writing.set(ideaId, written);
    return this.inFlight.track(written);
  }

  /** The Idea's Issue, or undefined when it has none or its folder is missing. */
  private issueOf(idea: Idea): IssueRef | undefined {
    const number = issueNumber(idea.issue);
    const { folder } = this.store.workspace(idea.workspaceId);
    return number !== undefined && isFolder(folder) ? { folder, number } : undefined;
  }

  /** The Idea, or undefined once it has been removed. */
  private findIdea(ideaId: string): Idea | undefined {
    try {
      return this.store.idea(ideaId);
    } catch (error) {
      if (error instanceof NotFound) return undefined;
      throw error;
    }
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
    const idea = this.findIdea(ideaId);
    return idea === undefined || idea.issue !== "";
  }
}
