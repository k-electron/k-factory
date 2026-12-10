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
 *
 * A sync reads the Workspace's Issues back and reconciles them into the store (#88, ADR 0013).
 * It waits for the Workspace's writes, and writes queued meanwhile wait for it, so it never
 * reads an Issue halfway through a write. Each write that reached GitHub is followed by a sync.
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
import { reconcile } from "./reconcile.ts";
import { type IssueRead, NotFound, type Store } from "./store.ts";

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
  /** The sync running, by Workspace, and whether another was asked for while it ran. */
  private readonly syncing = new Map<string, { done: Promise<void>; again: boolean }>();
  /** The read of GitHub in progress, by Workspace, which writes wait for. */
  private readonly reading = new Map<string, Promise<void>>();

  /**
   * `changed` is called whenever an Idea gets its Issue, or the reason it has none, and after
   * each sync; `inFlight` counts each open, write and sync, so stopping the server waits for
   * them.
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
    return this.write(ideaId, async (issue, idea) => {
      const place: IssuePlace = {
        stage: idea.stageId ? stageLabel(this.store.stage(idea.stageId).name) : null,
        done: idea.doneAt !== null,
      };
      return this.noted(idea.id, await this.github.placeIssue(issue, place), {
        stage: place.stage?.name ?? "",
        state: place.done ? "closed" : "open",
      });
    });
  }

  /** Shows a renamed Stage on the Issue of each Idea at it. */
  async placeAt(stageId: string): Promise<void> {
    const ideas = this.store.ideas().filter((idea) => idea.stageId === stageId);
    await Promise.all(ideas.map((idea) => this.place(idea.id)));
  }

  /** Sets the Idea's Issue's title or body, whichever `text` gives. */
  editText(ideaId: string, text: IssueText): Promise<void> {
    return this.write(ideaId, async (issue) =>
      this.noted(ideaId, await this.github.editIssueText(issue, text), {
        ...(text.title !== undefined ? { title: text.title } : {}),
        ...(text.body !== undefined ? { body: text.body } : {}),
      }),
    );
  }

  /**
   * Reads the Workspace's Issues from GitHub and brings their changes onto the board. A sync
   * asked for while one runs runs again once it ends, and both callers wait for that.
   */
  sync(workspaceId: string): Promise<void> {
    const running = this.syncing.get(workspaceId);
    if (running) {
      running.again = true;
      return running.done;
    }
    const state = { done: Promise.resolve(), again: false };
    state.done = (async () => {
      try {
        do {
          state.again = false;
          await this.syncOnce(workspaceId);
        } while (state.again);
      } finally {
        this.syncing.delete(workspaceId);
      }
    })();
    this.syncing.set(workspaceId, state);
    return this.inFlight.track(state.done);
  }

  /** One read of GitHub, after the Workspace's writes, while new writes wait. */
  private async syncOnce(workspaceId: string): Promise<void> {
    const { folder } = this.store.workspace(workspaceId);
    const ideas = this.store.ideas().filter((idea) => idea.workspaceId === workspaceId);
    await Promise.all(
      ideas.flatMap(({ id }) => [this.opening.get(id), this.writing.get(id)]),
    );
    const read = (async () => {
      const issues = isFolder(folder)
        ? await this.github.readIdeaIssues(folder)
        : { error: "The Workspace's folder is missing" };
      if ("error" in issues) {
        this.store.setWorkspaceSync(workspaceId, {
          error: issues.error,
          localOnly: "noRepo" in issues && issues.noRepo === true,
        });
      } else {
        if ("issues" in issues) reconcile(this.store, workspaceId, issues.issues);
        this.store.setWorkspaceSync(workspaceId, { at: Date.now() });
      }
    })();
    this.reading.set(
      workspaceId,
      read.catch(() => {}),
    );
    try {
      await read;
    } finally {
      this.reading.delete(workspaceId);
    }
    this.changed();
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
    const workspaceId = this.findIdea(ideaId)?.workspaceId ?? "";
    const before = Promise.all([
      this.opening.get(ideaId),
      this.writing.get(ideaId),
      this.reading.get(workspaceId),
    ]);
    const written = before
      .then(async () => {
        const idea = this.findIdea(ideaId);
        const issue = idea && this.issueOf(idea);
        if (!issue) return;
        const failed = await send(issue, idea);
        if (failed) console.error(`Issue for Idea ${ideaId}: ${failed.error}`);
        void this.sync(workspaceId);
      })
      .catch((error) => console.error(error))
      .finally(() => {
        if (this.writing.get(ideaId) === written) this.writing.delete(ideaId);
      });
    this.writing.set(ideaId, written);
    return this.inFlight.track(written);
  }

  /** Notes a write that reached GitHub as read, and passes its outcome on. */
  private noted(ideaId: string, outcome: WriteOutcome, written: Partial<IssueRead>) {
    if (!outcome && this.findIdea(ideaId)) this.store.noteWritten(ideaId, written);
    return outcome;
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
    // What the Issue opened with is what a sync compares GitHub against at first.
    if ("issue" in outcome) {
      this.store.setLastRead(ideaId, {
        title: idea.title,
        body: idea.notes,
        stage: "",
        state: "open",
      });
    }
    this.changed();
  }

  /** Whether the Idea has its Issue, counting a removed Idea as needing none. */
  private hasIssue(ideaId: string): boolean {
    const idea = this.findIdea(ideaId);
    return idea === undefined || idea.issue !== "";
  }
}
