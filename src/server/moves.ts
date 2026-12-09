/**
 * A Move as one operation (#13): change the Idea's place and record it, open its Issue when it
 * enters the Pipeline, then open or carry on its Session by the target Stage's Session policy.
 */
import type { MoveResponse } from "../shared/api.ts";
import { isFolder } from "./folders.ts";
import type { IssueTracker } from "./issues.ts";
import { FolderMissing, type Sessions } from "./sessions.ts";
import type { Store } from "./store.ts";

export class Moves {
  private readonly store: Store;
  private readonly sessions: Sessions;
  private readonly issues: IssueTracker;

  constructor(store: Store, sessions: Sessions, issues: IssueTracker) {
    this.store = store;
    this.sessions = sessions;
    this.issues = issues;
  }

  /**
   * Moves an Idea to a Stage, or to the Idea queue with null. A Move to the queue, or to the
   * Stage the Idea is in, opens nothing. A Move never stops a Session. When the Workspace's
   * folder is missing the Idea still moves, without an Issue or a Session.
   */
  async move(ideaId: string, to: string | null): Promise<MoveResponse> {
    const before = this.store.idea(ideaId);
    this.store.moveIdea(ideaId, to);
    if (to === null || before.stageId === to) {
      return { idea: this.store.idea(ideaId), sessionId: null };
    }
    if (before.stageId === null && before.issue === "") await this.openIssue(ideaId);
    try {
      const sessionId = await this.sessions.openAt(ideaId, this.store.stage(to).policy);
      return { idea: this.store.idea(ideaId), sessionId };
    } catch (error) {
      if (error instanceof FolderMissing) {
        return { idea: this.store.idea(ideaId), sessionId: null };
      }
      throw error;
    }
  }

  /** Opens the Idea's Issue, or keeps why it couldn't. */
  private async openIssue(ideaId: string): Promise<void> {
    const idea = this.store.idea(ideaId);
    const { folder } = this.store.workspace(idea.workspaceId);
    const opened = isFolder(folder)
      ? await this.issues.open(folder, idea.title, idea.notes)
      : { error: "The Workspace's folder is missing" };
    if ("issue" in opened) this.store.setIssue(ideaId, opened.issue, "");
    else this.store.setIssue(ideaId, "", opened.error);
  }
}
