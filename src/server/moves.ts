/**
 * A Move as one operation (#20): change the Idea's place and record it, open its Issue when it
 * enters the Pipeline if adding it didn't (#86), show the new place on the Issue (#87), then
 * open or carry on its Session by the target Stage's Session policy.
 */

import type { Idea, MoveResponse } from "../shared/api.ts";
import { isLocked, waitingOnWords } from "../shared/waiting.ts";
import type { IssueSync } from "./issue-sync.ts";
import { FolderMissing, type Sessions } from "./sessions.ts";
import { Conflict, type Store } from "./store.ts";

/** How a Move to Done treats the Idea's Sessions: they keep running unless asked to stop. */
export interface Finishing {
  stopSessions?: boolean;
}

/**
 * How a Move onto a Continue Stage carries on its conversation: compacted first when asked
 * (ticket 658). A Move that opens a fresh conversation, or none, ignores it.
 */
export interface Arriving {
  compactFirst?: boolean;
}

export class Moves {
  private readonly store: Store;
  private readonly sessions: Sessions;
  private readonly issues: IssueSync;

  constructor(store: Store, sessions: Sessions, issues: IssueSync) {
    this.store = store;
    this.sessions = sessions;
    this.issues = issues;
  }

  /**
   * Moves an Idea to a Stage, or to the Idea queue with null. A Move to the queue, or to the
   * Stage the Idea is in, opens nothing. A Move never stops a Session. When the Workspace's
   * folder is missing the Idea still moves, without an Issue or a Session. `flowId` names
   * the Flow the Idea goes along (#99).
   */
  async move(
    ideaId: string,
    to: string | null,
    flowId?: string,
    arriving: Arriving = {},
  ): Promise<MoveResponse> {
    const before = this.unlocked(ideaId);
    this.store.moveIdea(ideaId, to, flowId);
    this.settlePlace(ideaId, before);
    return this.arrive(ideaId, before, arriving);
  }

  /**
   * Moves an Idea along a route of its Stage (#62), which opens what a Move to the route's
   * Stage opens. A route to Done finishes the Idea and opens nothing.
   */
  async take(
    ideaId: string,
    routeId: string,
    finishing: Finishing = {},
    arriving: Arriving = {},
  ): Promise<MoveResponse> {
    if (finishing.stopSessions && this.store.route(routeId).toStageId !== null) {
      throw new RangeError("Only a Route to Done can stop Sessions");
    }
    const before = this.unlocked(ideaId);
    this.store.takeRoute(ideaId, routeId);
    this.settlePlace(ideaId, before);
    await this.settleSessions(ideaId, finishing);
    return this.arrive(ideaId, before, arriving);
  }

  /**
   * The Idea, unless an open issue blocks its Issue (#91): a child waiting on another decision
   * can't be Moved until that one closes on GitHub.
   */
  private unlocked(ideaId: string): Idea {
    const idea = this.store.idea(ideaId);
    if (isLocked(idea))
      throw new Conflict(
        `${idea.title} waits on ${waitingOnWords(idea)}. It moves once that closes.`,
      );
    return idea;
  }

  /**
   * Finishes an Idea at any Stage. It opens nothing, and leaves the Idea's Sessions running
   * unless `stopSessions` asks to stop them (#84).
   */
  async finish(ideaId: string, finishing: Finishing = {}): Promise<Idea> {
    const before = this.unlocked(ideaId);
    this.store.finishIdea(ideaId);
    this.settlePlace(ideaId, before);
    const idea = this.store.idea(ideaId);
    void this.issues.place(ideaId);
    await this.settleSessions(ideaId, finishing);
    return idea;
  }

  /**
   * A Move of the Owner's that changed the Idea's place decides it anew, so a note that GitHub
   * overruled an earlier one is settled (ticket 363, ADR 0060). Moves read from GitHub's
   * labels go through the store, not here, so they leave the note.
   */
  private settlePlace(ideaId: string, before: Idea): void {
    const now = this.store.idea(ideaId);
    if (now.stageId === before.stageId && now.doneAt === before.doneAt) return;
    if (now.notApplied.some((edit) => edit.field === "place"))
      this.store.clearNotApplied(ideaId, "place");
  }

  /**
   * Stops the Idea's Sessions if asked, then removes its worktree if nothing of it is left
   * running and nothing in it is unsaved (ticket 655).
   */
  private async settleSessions(
    ideaId: string,
    { stopSessions }: Finishing,
  ): Promise<void> {
    if (stopSessions) await this.sessions.endForIdeas(new Set([ideaId]));
    if (this.store.idea(ideaId).doneAt !== null)
      await this.sessions.settleWorktree(ideaId);
  }

  /**
   * Opens what an Idea that just moved needs where it is now: its Issue when it entered the
   * Pipeline, and its new place shown on that Issue, then its Session by the Stage's policy. A
   * Move that left the Pipeline opens no Session, and one that changed nothing does nothing.
   */
  private async arrive(
    ideaId: string,
    before: Idea,
    arriving: Arriving,
  ): Promise<MoveResponse> {
    const idea = this.store.idea(ideaId);
    const moved = (sessionId: string | null): MoveResponse => ({
      idea: this.store.idea(ideaId),
      sessionId,
    });
    if (idea.stageId === before.stageId && idea.doneAt === before.doneAt)
      return moved(null);
    if (before.stageId === null && idea.stageId !== null) await this.issues.open(ideaId);
    void this.issues.place(ideaId);
    if (idea.stageId === null) return moved(null);
    try {
      return moved(
        await this.sessions.openAt(
          ideaId,
          this.store.stage(idea.stageId).policy,
          arriving,
        ),
      );
    } catch (error) {
      if (error instanceof FolderMissing) return moved(null);
      throw error;
    }
  }
}
