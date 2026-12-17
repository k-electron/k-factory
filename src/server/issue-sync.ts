/**
 * Keeps each Idea's GitHub Issue in step with where the Idea is and what it says. The Issue
 * opens when the Idea is added, and again on its next Move onto the Pipeline if that failed
 * (#86, ADR-0011). Then each change is written through (#87, ADR 0012): a Move or Finish sets
 * the Issue's `stage:` label and whether it is open, and a title or notes edit sets its title or
 * body. Only the part that changed is written, so what an agent put on the Issue stays. A
 * deleted Idea's Issue is closed as not planned, so a later read doesn't bring it back.
 *
 * A sync reads the Workspace's Issues back and reconciles them into the store (#88, ADR 0013),
 * then reads each open Idea's sub-issues: its Tickets (#90) and child Ideas (#91), and the pull
 * request that closes its Issue (ticket 456).
 *
 * Opens, writes and reads run behind the answer, one at a time for each Workspace, in the order
 * they were asked for. So a read never sees an Issue between GitHub taking a change and the
 * board noting it, and each write writes what the Idea is when it runs. An Idea with no Issue,
 * such as one in a Workspace with no GitHub repo, writes nothing. Each open or write that
 * reached GitHub is followed by a sync.
 */

import type { Idea } from "../shared/api.ts";
import { FOLDER_MISSING, isFolder } from "./folders.ts";
import {
  type GitHub,
  IDEA_LABEL,
  type IssuePlace,
  type IssueRef,
  issueNumber,
  markedBody,
  type OpenedIssue,
  type SubIssuePlacement,
  type SubIssueRead,
  type WriteOutcome,
} from "./github.ts";
import type { InFlight } from "./in-flight.ts";
import type { IssueRead } from "./reconcile.ts";
import { adopt, linkOpened, reconcile, startOnFlow } from "./reconcile.ts";
import { stageLabel } from "./stage-label.ts";
import { NotFound, type Store } from "./store.ts";
import { decisionLabel } from "./wayfinder.ts";
import { TRIAGE_LABELS } from "./workspace-setup.ts";

/** A change to an Idea's text, as its Issue's title and body. */
interface IssueText {
  title?: string;
  body?: string;
}

export class IssueSync {
  private readonly store: Store;
  private readonly github: GitHub;
  private readonly changed: () => void;
  private readonly inFlight: InFlight;
  /** The last job queued, by Workspace. */
  private readonly queue = new Map<string, Promise<void>>();
  /** Issues being opened, by Idea. */
  private readonly opening = new Map<string, Promise<void>>();
  /** A sync queued that hasn't started, by Workspace, which later asks join. */
  private readonly syncQueued = new Map<string, Promise<void>>();

  /**
   * `changed` is called whenever an Idea gets its Issue, or the reason it has none, and after
   * each sync; `inFlight` counts each job, so stopping the server waits for them.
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
    const idea = this.withoutIssue(ideaId);
    if (!idea) return Promise.resolve();
    const opening = this.enqueue(idea.workspaceId, () => this.openNow(ideaId)).finally(
      () => this.opening.delete(ideaId),
    );
    this.opening.set(ideaId, opening);
    return opening;
  }

  /** Shows on the Idea's Issue where the Idea is now: its Stage, the Idea queue, or Done. */
  place(ideaId: string): Promise<void> {
    return this.write(ideaId, (issue, idea) => this.writePlace(issue, idea));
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
   * Closes the Issue of an Idea about to be deleted, as not planned. Call it before the Idea
   * goes: the Issue is taken from the Idea now, and reads pass over it until it is closed.
   */
  retire(ideaId: string): Promise<void> {
    const idea = this.findIdea(ideaId);
    const number = idea && issueNumber(idea.issue);
    if (!idea || number === undefined) return Promise.resolve();
    // Kept even while the folder is missing: a sync once it is back closes it (#785).
    const { folder } = this.store.workspace(idea.workspaceId);
    return this.close(idea.workspaceId, { folder, number });
  }

  /**
   * Closes the Issue of a deleted Idea as not planned, after the Workspace's earlier jobs. The
   * Issue is kept as retired in the store until the close goes through, so reads pass over it
   * and each sync tries again, across a restart too (ticket 332).
   */
  private close(workspaceId: string, issue: IssueRef): Promise<void> {
    // A Workspace deleted meanwhile has no reads left to pass over the Issue: it is closed once.
    if (this.store.workspaces().some((each) => each.id === workspaceId))
      this.store.retireIssue(workspaceId, issue);
    return this.enqueue(workspaceId, () => this.closeRetired(issue));
  }

  /** Closes a retired Issue as not planned, and forgets it once GitHub has. */
  private async closeRetired(issue: IssueRef): Promise<void> {
    const failed = await this.github.placeIssue(issue, {
      stage: null,
      done: true,
      notPlanned: true,
    });
    if (failed) console.error(`Issue #${issue.number}: ${failed.error}`);
    else this.store.forgetRetiredIssue(issue);
  }

  /**
   * Reads the Workspace's Issues from GitHub and brings their changes onto the board, after the
   * jobs already queued for it. Asks made before it starts share it.
   */
  sync(workspaceId: string): Promise<void> {
    const queued = this.syncQueued.get(workspaceId);
    if (queued) return queued;
    const sync = this.enqueue(workspaceId, () => {
      this.syncQueued.delete(workspaceId);
      return this.syncOnce(workspaceId);
    });
    this.syncQueued.set(workspaceId, sync);
    return sync;
  }

  /** One read of GitHub. A failure, even reconciling, is kept as the Workspace's sync error. */
  private async syncOnce(workspaceId: string): Promise<void> {
    const { folder } = this.store.workspace(workspaceId);
    try {
      const issues = isFolder(folder)
        ? await this.github.readIdeaIssues(folder)
        : { error: FOLDER_MISSING };
      if ("error" in issues) {
        this.store.setWorkspaceSync(workspaceId, {
          error: issues.error,
          localOnly: "noRepo" in issues && issues.noRepo === true,
        });
      } else {
        const open = this.openIdeas(workspaceId);
        if ("issues" in issues) {
          if (issues.issuesUrl) this.store.setIssuesUrl(workspaceId, issues.issuesUrl);
          const retired = this.store.retiredIssues(workspaceId);
          const kept = issues.issues.filter(
            (issue) =>
              !retired.some(
                (each) => each.folder === folder && each.number === issue.number,
              ),
          );
          reconcile(this.store, workspaceId, kept);
        }
        // Also when GitHub answered that nothing changed, since a close that failed changed nothing (#789).
        for (const issue of this.store.retiredIssues(workspaceId))
          await this.closeRetired(issue);
        const now = this.openIdeas(workspaceId);
        const parents = new Set(now.map((idea) => idea.parentId));
        const subIssueFailure = await this.readSubIssuesAndPulls([
          ...now,
          ...this.store
            .ideas()
            .filter(
              (idea) =>
                idea.doneAt !== null &&
                (parents.has(idea.id) || open.some((each) => each.id === idea.id)),
            ),
        ]);
        this.pushUnsynced(workspaceId);
        this.openMissing(workspaceId);
        this.store.setWorkspaceSync(
          workspaceId,
          subIssueFailure
            ? { error: subIssueFailure.error, localOnly: false }
            : { at: Date.now() },
        );
      }
    } catch (error) {
      // What was read wasn't taken in, so the next read reads it all again.
      this.github.forgetRead(folder);
      this.store.setWorkspaceSync(workspaceId, {
        error: error instanceof Error ? error.message : String(error),
        localOnly: false,
      });
    }
    this.changed();
  }

  /** The Workspace's Ideas that aren't Done, whose sub-issues a sync reads (#90, #91). */
  private openIdeas(workspaceId: string): Idea[] {
    return this.store
      .ideas()
      .filter((idea) => idea.workspaceId === workspaceId && idea.doneAt === null);
  }

  /**
   * Puts each decision added under `parent` whose Issue couldn't go under the parent's when it
   * opened there now, or keeps why it still can't (#91).
   */
  private async linkPending(parent: Idea, parentIssue: IssueRef): Promise<void> {
    for (const child of this.store.ideas()) {
      const number = issueNumber(child.issue);
      if (child.parentId !== parent.id || !child.linkError || number === undefined)
        continue;
      const linked = await this.github.linkSubIssue(parentIssue, number);
      this.store.setLinkError(child.id, linked?.error ?? "");
    }
  }

  /**
   * Reads the sub-issues of each of `ideas` that has an Issue (#90, #91), and the pull request
   * that closes it (ticket 456): the Ideas open now, and those that were open before this sync
   * reconciled, so one finished on GitHub as its last Ticket closed gets that last read. A Done
   * Idea keeps what it had after that, and so does one whose read failed. Says which Issue's
   * read failed first, and why, if one did.
   */
  private async readSubIssuesAndPulls(
    ideas: Idea[],
  ): Promise<{ error: string } | undefined> {
    let failed: { error: string } | undefined;
    for (const idea of ideas) {
      const issue = this.issueOf(idea);
      if (!issue) continue;
      const read = await this.github.readSubIssues(issue);
      if ("error" in read)
        failed ??= {
          error: `Couldn't read the sub-issues of #${issue.number}: ${read.error}`,
        };
      else if (this.findIdea(idea.id)) {
        const taken = await this.takeSubIssues(idea, read);
        if (taken) failed ??= taken;
      }
      // After the read, so a decision already under the parent's Issue isn't put there twice.
      await this.linkPending(idea, issue);
      const linked = await this.github.readLinkedPull(issue);
      if ("error" in linked)
        failed ??= {
          error: `Couldn't read the pull request that closes #${issue.number}: ${linked.error}`,
        };
      else if (this.findIdea(idea.id)) this.store.setPullRequest(idea.id, linked.pull);
    }
    return failed;
  }

  /**
   * Keeps an Idea's Tickets and child count, and links its children (#91): a child Issue no
   * Idea has yet becomes a new Idea while it is open, one first linked from the Idea queue
   * starts on its decision's Flow, and one without the `idea` label gets it, so the Workspace's
   * read of its Issues includes it from then on. A child no longer on the parent's map is a
   * child no more, unless it is still going under it; those count too (ticket 159). Says which
   * child couldn't be labelled, if one couldn't.
   */
  private async takeSubIssues(parent: Idea, read: SubIssueRead): Promise<WriteOutcome> {
    let failed: WriteOutcome;
    const listed = new Set(read.children.map((child) => `#${child.number}`));
    const unlisted = () =>
      this.store
        .ideas()
        .filter((idea) => idea.parentId === parent.id && !listed.has(idea.issue));
    // A decision added on the board isn't under the parent's Issue until its own opens there, so
    // GitHub's list leaves it out until then and the count adds it (ticket 159).
    const onTheirWay = unlisted().filter(goingUnder);
    const done =
      read.children.filter((child) => child.state === "closed").length +
      onTheirWay.filter((child) => child.doneAt !== null).length;
    this.store.setSubIssues(parent.id, {
      tickets: read.tickets,
      children: { done, total: read.children.length + onTheirWay.length },
    });
    const { folder } = this.store.workspace(parent.workspaceId);
    // A child deleted while its parent's sub-issues were read stays deleted (#781).
    const retired = this.store
      .retiredIssues(parent.workspaceId)
      .filter((each) => each.folder === folder);
    for (const child of read.children) {
      linkOpened(this.store, parent.workspaceId, child);
      const known = this.store.ideaOfIssue(parent.workspaceId, child.number);
      // Listed under the parent's Issue, it is no longer on its way there.
      if (known?.linkError) this.store.setLinkError(known.id, "");
      if (!known && child.state === "closed") continue;
      if (!known && retired.some((each) => each.number === child.number)) continue;
      const id = known?.id ?? adopt(this.store, parent.workspaceId, child, child.flow);
      if (known && known.parentId !== parent.id && !known.stageId && !known.doneAt)
        startOnFlow(this.store, id, child, child.flow);
      this.store.setChildOf(id, parent.id, child.waitingOn);
      if (!child.labels.includes(IDEA_LABEL.name)) {
        const labelled = await this.github.labelIdea({ folder, number: child.number });
        if (labelled)
          failed ??= { error: `Couldn't label #${child.number} idea: ${labelled.error}` };
      }
    }
    // Read again: a child may have gone while a label was being written.
    for (const idea of unlisted()) {
      if (!goingUnder(idea)) this.store.setChildOf(idea.id, null, []);
    }
    return failed;
  }

  /**
   * Opens the Issue of each Idea not Done that still has none, such as one added while GitHub
   * couldn't be reached (#787). Run it once the repo has been read and its Issues linked, so an
   * Issue GitHub already opened for an Idea is linked, not opened again.
   */
  private openMissing(workspaceId: string): void {
    for (const idea of this.openIdeas(workspaceId)) {
      if (idea.issue === "") void this.open(idea.id);
    }
  }

  /**
   * Queues a catch-up for each Idea with a change its Issue hasn't got, such as one made while
   * GitHub couldn't be reached (#89). Run it after a reconcile, so GitHub already won the
   * fields it changed.
   */
  private pushUnsynced(workspaceId: string): void {
    for (const idea of this.store.ideas()) {
      if (idea.workspaceId === workspaceId && idea.unsynced) void this.catchUp(idea.id);
    }
  }

  /** Writes each part the Issue hasn't got, as the Idea is when the write runs. */
  private catchUp(ideaId: string): Promise<void> {
    return this.write(ideaId, async (issue, idea) => {
      const diff = this.store.unsyncedDiff(idea.id);
      if (!diff) return undefined;
      const board = this.store.boardIssueOf(idea.id);
      const text: IssueText = {
        ...(diff.title ? { title: board.title } : {}),
        ...(diff.body ? { body: board.body } : {}),
      };
      if (diff.title || diff.body) {
        const failed = this.noted(
          idea.id,
          await this.github.editIssueText(issue, text),
          text,
        );
        if (failed) return failed;
      }
      return diff.place ? this.writePlace(issue, idea) : undefined;
    });
  }

  /**
   * Queues a write to the Idea's Issue. The Idea is read when the write runs, so it writes what
   * the Idea is by then, to the Issue it has by then. A write that fails is logged, and the next
   * sync tries it again (#89). A write that reached GitHub is followed by a sync.
   */
  private write(
    ideaId: string,
    send: (issue: IssueRef, idea: Idea) => Promise<WriteOutcome>,
  ): Promise<void> {
    const workspaceId = this.findIdea(ideaId)?.workspaceId;
    if (workspaceId === undefined) return Promise.resolve();
    return this.enqueue(workspaceId, async () => {
      const idea = this.findIdea(ideaId);
      const issue = idea && this.issueOf(idea);
      if (!issue) return;
      const failed = await send(issue, idea);
      if (failed) console.error(`Issue for Idea ${ideaId}: ${failed.error}`);
      else void this.sync(workspaceId);
    });
  }

  /**
   * Makes the triage labels the Workspace's repo lacks, for Skills setup (ticket 531). A label
   * that can't be made, as in a folder with no GitHub repo yet, is logged and left to the
   * skill, which makes the labels it lacks once it has wired the repo up.
   */
  triageLabels(workspaceId: string): Promise<void> {
    const { folder } = this.store.workspace(workspaceId);
    return this.enqueue(workspaceId, async () => {
      const failed = await this.github.makeLabels(folder, TRIAGE_LABELS);
      if (failed) console.error(`Triage labels in ${folder}: ${failed.error}`);
    });
  }

  /**
   * Runs `job` after the Workspace's earlier jobs. The promise never rejects: a job that throws
   * is logged.
   */
  private enqueue(workspaceId: string, job: () => Promise<void>): Promise<void> {
    const queued = (this.queue.get(workspaceId) ?? Promise.resolve())
      .then(job)
      .catch((error) => console.error(error))
      .finally(() => {
        if (this.queue.get(workspaceId) === queued) this.queue.delete(workspaceId);
      });
    this.queue.set(workspaceId, queued);
    return this.inFlight.track(queued);
  }

  /** Sets the Issue's `stage:` label and state to where the Idea is, and notes it. */
  private async writePlace(issue: IssueRef, idea: Idea): Promise<WriteOutcome> {
    const place: IssuePlace = {
      stage: idea.stageId ? stageLabel(this.store.stage(idea.stageId).name) : null,
      done: idea.doneAt !== null,
    };
    return this.noted(idea.id, await this.github.placeIssue(issue, place), {
      stage: place.stage?.name ?? "",
      state: place.done ? "closed" : "open",
    });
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

  /** The Idea while it exists and has no Issue yet; undefined otherwise. */
  private withoutIssue(ideaId: string): Idea | undefined {
    const idea = this.findIdea(ideaId);
    return idea?.issue === "" ? idea : undefined;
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
   * How a child's Issue opens (#91): labelled for the decision its Flow answers, under its
   * parent's Issue if the parent has one. Undefined for an Idea that isn't a child.
   */
  private subIssuePlacement(idea: Idea): SubIssuePlacement | undefined {
    const parent = idea.parentId ? this.findIdea(idea.parentId) : undefined;
    const flow = this.store.flows().find((each) => each.id === idea.flowId);
    const label = flow && decisionLabel(flow.name);
    if (!parent || !label) return undefined;
    return { label, parent: this.issueOf(parent)?.number };
  }

  /**
   * Opens the Idea's Issue, or keeps why it couldn't. An Issue the Owner typed in meanwhile
   * stays, and an Idea removed meanwhile is left gone.
   */
  private async openNow(ideaId: string): Promise<void> {
    const idea = this.withoutIssue(ideaId);
    if (!idea) return;
    const { folder } = this.store.workspace(idea.workspaceId);
    const outcome: OpenedIssue = isFolder(folder)
      ? await this.github.openIdeaIssue(
          folder,
          idea.title,
          markedBody(idea.notes, idea.id),
          this.subIssuePlacement(idea),
        )
      : { error: FOLDER_MISSING };
    if (!this.findIdea(ideaId)) {
      // Deleted while its Issue opened: the Issue goes the way of a deleted Idea's.
      const number = "issue" in outcome ? issueNumber(outcome.issue) : undefined;
      if (number !== undefined) void this.close(idea.workspaceId, { folder, number });
      return;
    }
    if (!this.withoutIssue(ideaId)) return;
    this.store.setIssue(ideaId, "issue" in outcome ? { issue: outcome.issue } : outcome);
    if ("linkError" in outcome && outcome.linkError)
      this.store.setLinkError(ideaId, outcome.linkError);
    // What the Issue opened with is what a sync compares GitHub against at first.
    if ("issue" in outcome) {
      this.store.setLastRead(ideaId, {
        title: idea.title,
        body: idea.notes,
        stage: "",
        state: "open",
      });
      void this.sync(idea.workspaceId);
    }
    this.changed();
  }
}

/**
 * Whether a child added on the board is still on its way under its parent's Issue: its own
 * hasn't opened, or hasn't gone under yet (ticket 91).
 */
function goingUnder(child: Idea): boolean {
  return child.issue === "" || child.linkError !== "";
}
