/**
 * Brings what GitHub says about a Workspace's Ideas into the store (#88, ADR 0013). GitHub wins
 * each field it changed since the board last read it; a field GitHub still has as last read
 * keeps the board's value, so a board change GitHub hasn't got yet isn't undone. A Move that
 * comes from GitHub opens no Session. Here too is how the board's view of an Idea's Issue
 * differs from another, which the Store reads for an Idea's unsynced mark.
 */

import type { Idea, NotApplied } from "../shared/api.ts";
import type { GitHubIssue } from "./github.ts";
import { STAGE_PREFIX, stageLabel } from "./stage-label.ts";
import type { Store } from "./store.ts";

/**
 * Reconciles the Workspace's `idea` Issues into the store, and says whether anything on the
 * board changed. An open Issue no Idea has becomes a new Idea; a closed one is left alone. A
 * new Idea from an Outside Issue starts at the first Stage of the Triage Flow (#880).
 */
export function reconcile(
  store: Store,
  workspaceId: string,
  issues: GitHubIssue[],
): boolean {
  const ideas = store.ideas().filter((idea) => idea.workspaceId === workspaceId);
  const byIssue = new Map(ideas.map((idea) => [idea.issue, idea.id]));
  const stageOf = stagesByLabel(store);
  let changed = false;
  for (const issue of issues) {
    const read = readOf(issue);
    const ideaId =
      byIssue.get(`#${issue.number}`) ?? linkOpened(store, workspaceId, issue);
    if (ideaId === undefined) {
      if (read.state === "open") {
        const id = arrive(store, workspaceId, issue, read, stageOf);
        if (outside(issue)) startOnFlow(store, id, issue, "Triage");
        changed = true;
      }
      continue;
    }
    const last = store.lastRead(ideaId);
    if (last) changed = apply(store, ideaId, last, read, stageOf) || changed;
    store.setLastRead(ideaId, keep(read));
  }
  return changed;
}

/**
 * Whether someone outside the repo opened `issue`, an Outside Issue: GitHub's author association
 * isn't owner, member or collaborator, the test Matt Pocock's skills use (#880).
 */
function outside(issue: GitHubIssue): boolean {
  return !["OWNER", "MEMBER", "COLLABORATOR"].includes(issue.authorAssociation);
}

/**
 * Links `issue` to the Idea it was opened for, when that Idea still has no Issue because the
 * store never heard GitHub opened it (#787): the Host died, or the answer was lost. It counts
 * as just read, so the board's own changes go on to it. A decision is taken as not yet under
 * its parent's Issue until its parent's sub-issues say so. Returns the Idea's id.
 */
export function linkOpened(
  store: Store,
  workspaceId: string,
  issue: GitHubIssue,
): string | undefined {
  const idea = issue.ideaId
    ? store.ideas().find((each) => each.id === issue.ideaId)
    : undefined;
  if (!idea || idea.workspaceId !== workspaceId || idea.issue !== "") return undefined;
  store.setIssue(idea.id, { issue: `#${issue.number}` });
  store.setLastRead(idea.id, keep(readOf(issue)));
  if (idea.parentId) store.setLinkError(idea.id, "Not under its parent's Issue yet");
  return idea.id;
}

/** What the board read from an Issue: what it keeps, its `stage:` labels and how it closed. */
type Read = IssueRead & { stages: string[]; notPlanned: boolean };

/** The parts of an Issue the board follows. Its stage is "" with no `stage:` label. */
function readOf(issue: GitHubIssue): Read {
  const stages = issue.labels.filter((label) => label.startsWith(STAGE_PREFIX));
  return {
    title: issue.title,
    body: issue.body,
    stage:
      stages.length === 1
        ? (stages[0] ?? "")
        : stages.length === 0
          ? ""
          : stages.join(","),
    stages,
    state: issue.state,
    notPlanned: issue.stateReason === "not_planned",
  };
}

/** What the store keeps of a read. */
function keep({ title, body, stage, state }: Read): IssueRead {
  return { title, body, stage, state };
}

/** A new Idea for an open Issue: at its Stage's label, or in the Idea queue. */
function arrive(
  store: Store,
  workspaceId: string,
  issue: GitHubIssue,
  read: Read,
  stageOf: Map<string, string>,
): string {
  const { id } = store.createIdea(workspaceId, issue.title, issue.body);
  store.setIssue(id, { issue: `#${issue.number}` });
  place(store, id, read, stageOf);
  store.setLastRead(id, keep(read));
  return id;
}

/**
 * A new child Idea for an open sub-issue (#91), returning its id. A `stage:` label places it,
 * as it does any Issue; with none it starts at the first Stage of `flowName`, the Flow its
 * wayfinder label asks for, or waits in the Idea queue when there is none.
 */
export function adopt(
  store: Store,
  workspaceId: string,
  issue: GitHubIssue,
  flowName: string | null,
): string {
  const id = arrive(store, workspaceId, issue, readOf(issue), stagesByLabel(store));
  startOnFlow(store, id, issue, flowName);
  return id;
}

/**
 * Puts an Idea on the first Stage of the Flow named `flowName` (#91), unless its Issue's stage
 * label already placed it.
 */
export function startOnFlow(
  store: Store,
  id: string,
  issue: GitHubIssue,
  flowName: string | null,
): void {
  const flow = store.flows().find((each) => each.name === flowName);
  const first = flow?.stageIds[0];
  if (readOf(issue).stages.length === 0 && flow && first)
    store.moveIdea(id, first, flow.id);
}

/** Each Stage's id, by its `stage:` label. */
function stagesByLabel(store: Store): Map<string, string> {
  return new Map(store.stages().map((stage) => [stageLabel(stage.name).name, stage.id]));
}

/**
 * Applies each field GitHub changed since `last`, and says whether any did. A field the board
 * changed too, to something else, keeps GitHub's value, and the Idea notes the board's edit
 * wasn't applied (#89). A field only the board changed stays, for the sync to push.
 */
function apply(
  store: Store,
  ideaId: string,
  last: IssueRead,
  read: Read,
  stageOf: Map<string, string>,
): boolean {
  const idea = store.idea(ideaId);
  const board = store.boardIssueOf(ideaId);
  const overruled: NotApplied[] = [];
  // The board changed the field too, to something GitHub doesn't have.
  const clashes = (field: "title" | "body") =>
    board[field] !== last[field] && board[field] !== read[field];
  let changed = false;
  const text: { title?: string; notes?: string } = {};
  if (read.title !== last.title) {
    if (clashes("title")) overruled.push({ field: "title", board: board.title });
    text.title = read.title;
  }
  if (read.body !== last.body) {
    if (clashes("body")) overruled.push({ field: "notes", board: board.body });
    text.notes = read.body;
  }
  if (Object.keys(text).length > 0) {
    store.updateIdea(ideaId, text);
    changed = true;
  }
  const placeMoved = read.state !== last.state || read.stage !== last.stage;
  if (placeMoved) {
    const boardMoved = issueDiff(board, last, idea.unknownStage !== "").place;
    const whereGitHubIs = !issueDiff(board, read, false).place;
    if (boardMoved && !whereGitHubIs) {
      overruled.push({ field: "place", board: placeName(idea, store) });
    }
    if (read.state === "closed") {
      if (idea.doneAt === null) {
        store.closeIdea(ideaId, read.notPlanned);
        changed = true;
      }
    } else {
      place(store, ideaId, read, stageOf);
      changed = true;
    }
  }
  store.addNotApplied(ideaId, overruled);
  return changed || overruled.length > 0;
}

/** Where the Idea is on the board, in words: its Stage's name, the Idea queue, or Done. */
function placeName(idea: Idea, store: Store): string {
  if (idea.doneAt !== null) return "Done";
  return idea.stageId ? store.stage(idea.stageId).name : "Idea queue";
}

/**
 * Puts an Idea where its Issue's one `stage:` label says, or in the Idea queue with none. A
 * label that names no Stage sends the Idea to the Idea queue, flagged with the label; more than
 * one leaves it where it is, flagged with them all, as GitHub is changing it. Any Move clears
 * the flag.
 */
function place(
  store: Store,
  ideaId: string,
  read: Read,
  stageOf: Map<string, string>,
): void {
  if (read.stages.length > 1) {
    store.setUnknownStage(ideaId, read.stage);
    return;
  }
  const stageId = read.stage === "" ? null : stageOf.get(read.stage);
  store.moveIdea(ideaId, stageId ?? null);
  store.setUnknownStage(ideaId, stageId === undefined ? read.stage : "");
}

/** An Idea's Issue as the board last read it from GitHub. */
export interface IssueRead {
  title: string;
  body: string;
  /** Its one `stage:` label, or "" when it has none. */
  stage: string;
  state: "open" | "closed";
}

/**
 * An Idea's Issue as the board has the Idea: its title, its notes as the body, its Stage's
 * label ("" in the Idea queue or Done) and closed once Done.
 */
export function boardIssue(idea: {
  title: string;
  notes: string;
  stageName: string | null;
  done: boolean;
}): IssueRead {
  return {
    title: idea.title,
    body: idea.notes,
    stage: idea.stageName === null ? "" : stageLabel(idea.stageName).name,
    state: idea.done ? "closed" : "open",
  };
}

/** Which parts of an Idea's Issue differ between two views of it (#89). */
export interface IssueDiff {
  title: boolean;
  body: boolean;
  /** Its Stage's label and whether it is open; a closed Issue's labels don't count. */
  place: boolean;
}

/**
 * How the board's view of an Issue differs from `other`, such as what the board last read or
 * wrote, or what GitHub has now. Done is a closed Issue, whatever labels it has, so a label on
 * a closed Issue is GitHub's to keep. With `placeLeftAlone`, while the Idea is flagged for
 * `stage:` labels the board doesn't follow, its place doesn't count.
 */
export function issueDiff(
  board: IssueRead,
  other: IssueRead,
  placeLeftAlone: boolean,
): IssueDiff {
  const place =
    board.state === "closed"
      ? other.state !== "closed"
      : other.state !== "open" || other.stage !== board.stage;
  return {
    title: board.title !== other.title,
    body: board.body !== other.body,
    place: !placeLeftAlone && place,
  };
}

/** Whether a diff has any part. */
function differs(diff: IssueDiff): boolean {
  return diff.title || diff.body || diff.place;
}

/**
 * Whether the board has a change the Idea's Issue hasn't got: a part that differs from what
 * the board last read or wrote of it.
 */
export function unsynced(row: Record<string, string | number | null>): boolean {
  if (row.issue === "" || row.read_state === null) return false;
  const board = boardIssue({
    title: row.title as string,
    notes: row.notes as string,
    stageName: (row.stage_name as string | null) ?? null,
    done: row.done_at !== null,
  });
  const last: IssueRead = {
    title: row.read_title as string,
    body: row.read_body as string,
    stage: row.read_stage as string,
    state: row.read_state === "closed" ? "closed" : "open",
  };
  return differs(issueDiff(board, last, row.unknown_stage !== ""));
}
