/**
 * A Move as one operation (#20): change the Idea's place and record it, open its Issue when it
 * enters the Pipeline, then open or carry on its Session by the target Stage's Session policy.
 */
import type { Idea, MoveResponse } from "../shared/api.ts";
import { isFolder } from "./folders.ts";
import type { IssueOutcome, IssueTracker } from "./issues.ts";
import { FolderMissing, type Sessions } from "./sessions.ts";
import type { Store } from "./store.ts";

/** How a Move to Done treats the Idea's Sessions: they keep running unless asked to stop. */
export interface Finishing {
  stopSessions?: boolean;
}

export class Moves {
  private readonly store: Store;
  private readonly sessions: Sessions;
  private readonly issues: IssueTracker;
  /** Issues being opened, by Idea, so a Move made meanwhile waits rather than opening another. */
  private readonly opening = new Map<string, Promise<void>>();

  constructor(store: Store, sessions: Sessions, issues: IssueTracker) {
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
  async move(ideaId: string, to: string | null, flowId?: string): Promise<MoveResponse> {
    const from = this.store.idea(ideaId).stageId;
    this.store.moveIdea(ideaId, to, flowId);
    return this.arrive(ideaId, from);
  }

  /**
   * Moves an Idea along a route of its Stage (#62), which opens what a Move to the route's
   * Stage opens. A route to Done finishes the Idea and opens nothing.
   */
  async take(
    ideaId: string,
    routeId: string,
    finishing: Finishing = {},
  ): Promise<MoveResponse> {
    if (finishing.stopSessions && this.store.route(routeId).toStageId !== null) {
      throw new RangeError("Only a Route to Done can stop Sessions");
    }
    const from = this.store.idea(ideaId).stageId;
    this.store.takeRoute(ideaId, routeId);
    await this.stopIfAsked(ideaId, finishing);
    return this.arrive(ideaId, from);
  }

  /**
   * Finishes an Idea at any Stage. It opens nothing, and leaves the Idea's Sessions running
   * unless `stopSessions` asks to stop them (#84).
   */
  async finish(ideaId: string, finishing: Finishing = {}): Promise<Idea> {
    const idea = this.store.finishIdea(ideaId);
    await this.stopIfAsked(ideaId, finishing);
    return idea;
  }

  private async stopIfAsked(ideaId: string, { stopSessions }: Finishing): Promise<void> {
    if (stopSessions) await this.sessions.endForIdeas(new Set([ideaId]));
  }

  /**
   * Opens what an Idea that just moved from `from` needs where it is now: its Issue when it
   * entered the Pipeline, then its Session by the Stage's policy. A Move that left the
   * Pipeline, or stayed put, opens nothing.
   */
  private async arrive(ideaId: string, from: string | null): Promise<MoveResponse> {
    const to = this.store.idea(ideaId).stageId;
    const moved = (sessionId: string | null): MoveResponse => ({
      idea: this.store.idea(ideaId),
      sessionId,
    });
    if (to === null || from === to) return moved(null);
    if (from === null) await this.issueFor(ideaId);
    try {
      return moved(await this.sessions.openAt(ideaId, this.store.stage(to).policy));
    } catch (error) {
      if (error instanceof FolderMissing) return moved(null);
      throw error;
    }
  }

  /** Opens the Idea's Issue unless it has one, or waits for the one already being opened. */
  private issueFor(ideaId: string): Promise<void> {
    const pending = this.opening.get(ideaId);
    if (pending) return pending;
    if (this.store.idea(ideaId).issue !== "") return Promise.resolve();
    const opening = this.openIssue(ideaId).finally(() => this.opening.delete(ideaId));
    this.opening.set(ideaId, opening);
    return opening;
  }

  /** Opens the Idea's Issue, or keeps why it couldn't; an Issue typed in meanwhile stays. */
  private async openIssue(ideaId: string): Promise<void> {
    const idea = this.store.idea(ideaId);
    const { folder } = this.store.workspace(idea.workspaceId);
    const outcome: IssueOutcome = isFolder(folder)
      ? await this.issues.open(folder, idea.title, idea.notes)
      : { error: "The Workspace's folder is missing" };
    if (this.store.idea(ideaId).issue === "") this.store.setIssue(ideaId, outcome);
  }
}
