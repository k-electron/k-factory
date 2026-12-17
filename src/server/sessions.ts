/**
 * Opening a Claude Session for an Idea at its Stage, with the Stage's Launch options and the
 * Workspace's Overrides, or for a Workspace, as Skills setup's Workspace Session (ADR 0031).
 * A `fresh` open starts a new Claude conversation. A `continue` open carries on the Idea's last
 * conversation: in its Session when that is still running, or in a new Session when it has
 * Stopped. Either way the Stage's Prompt, or its Return Prompt when that conversation has been
 * at the Stage before, filled in for the Idea, is typed into Claude Code's input once it is
 * ready, and never sent (ADR-0006).
 */

import { randomUUID } from "node:crypto";
import type { OpenSessionRequest, Session, SessionEnding, Stage } from "../shared/api.ts";
import { effectiveLaunchOptions, type LaunchOptions } from "../shared/launch-options.ts";
import {
  buildStage,
  isSessionPolicy,
  openToContinue,
  renderPrompt,
  type SessionPolicy,
} from "../shared/pipeline.ts";
import type { TranscriptPage } from "../shared/transcript.ts";
import {
  CARRY_ON_AFTER_LIMIT,
  carriesOnAfterLimit,
  limitHasReset,
} from "./carry-on-after-limit.ts";
import {
  CARRY_ON_TRIES_MS,
  nextTry,
  seenTurn,
  stoppedByItself,
} from "./carry-on-after-stop.ts";
import { type Conversation, claudeCommand } from "./claude-launch.ts";
import { FOLDER_MISSING, isFolder } from "./folders.ts";
import {
  canHoldWorktrees,
  excludeWorktrees,
  removeIfSettled,
  worktreeName,
} from "./idea-worktree.ts";
import type { PlanReading } from "./meters.ts";
import { ownerStatusLine } from "./status-line.ts";
import {
  NotFound,
  type OwedPrompt,
  Refused,
  type SessionRow,
  type Store,
} from "./store.ts";
import type { HeldSession, TmuxDriver } from "./tmux.ts";
import {
  isConversationId,
  readTranscriptPage,
  readTranscriptSince,
  reportedTranscript,
} from "./transcript.ts";
import { writeAgentsFile } from "./workspace-setup.ts";

/** What Carry on types into a Session it starts, unsent (#149, ADR 0026). */
const CARRY_ON_PROMPT = "Carry on where you stopped. Check the working tree first.";

/** The Workspace's folder is gone, so no Session can open in it. */
const STOPPED =
  "This Session has stopped. Carry on to pick up the conversation where it left off.";

export class FolderMissing extends Refused {
  constructor() {
    super(FOLDER_MISSING);
  }
}

/** What Skills setup types into its Workspace Session, unsent, for the Owner to send (spec 196). */
export const SKILLS_SETUP_PROMPT = "/setup-matt-pocock-skills";

/**
 * Skills setup's Launch options (spec 196): Opus, as the Owner runs grills, since setup is a
 * back-and-forth; Claude Code's own effort; no advisor.
 */
const SKILLS_SETUP_LAUNCH: LaunchOptions = {
  model: "opus",
  effort: "default",
  advisor: "off",
};

export class Sessions {
  private readonly store: Store;
  private readonly tmux: TmuxDriver;
  private readonly claudeProgram: string;
  /** The Owner's own Claude Code settings folder, where their status line is (ticket 166). */
  private readonly claudeConfigDir: string;
  /**
   * For each Session this server started, when the next Prompt can be typed into it: once its
   * Claude Code is ready and every Prompt before it has gone in, so Prompts arrive in order.
   * A Session this Instance didn't start is waited on until it reports a conversation (#151).
   */
  private readonly typing = new Map<string, Promise<void>>();
  /** Pastes under way, which a stop lets finish. */
  private readonly pasting = new Set<Promise<void>>();
  /** Set once this Instance stops: nothing more is typed, as when its process ends. */
  private closed = false;
  /** The checks that release a ready wait once its Session stops running. */
  private readonly watches = new Set<ReturnType<typeof setInterval>>();
  /** The last read of what tmux holds, so reads follow conversations in the order they ran. */
  private following: Promise<unknown> = Promise.resolve();
  /** Which read of tmux each reading was, so an older one is never acted on after a newer one. */
  private readonly readOrder = new WeakMap<object, number>();
  private reads = 0;
  /** The newest read Carry on after a stop has looked at, and whether it is looking now. */
  private stopsSeenUpTo = 0;
  private lookingAtStops = false;
  /** Each Session's plan reading as k-factory last saw it; undefined before the first look. */
  private planSeen: Map<string, string> | undefined;
  /** Skills setup opens under way, by Workspace, so two at once share one Session. */
  private readonly settingUp = new Map<string, Promise<string>>();

  constructor(
    store: Store,
    tmux: TmuxDriver,
    claudeProgram: string,
    claudeConfigDir: string,
  ) {
    this.store = store;
    this.tmux = tmux;
    this.claudeProgram = claudeProgram;
    this.claudeConfigDir = claudeConfigDir;
  }

  /**
   * A page of the Transcript of the conversation Session `id` runs now (#141): the latest, the
   * one `before` a cursor, or the turns `since` one (ticket 143). Undefined when tmux doesn't
   * hold the Session.
   */
  async transcript(
    id: string,
    at: { before?: string; since?: string } = {},
  ): Promise<TranscriptPage | undefined> {
    const path = await this.transcriptFile(id);
    if (path === undefined) return undefined;
    if (path === null) return { status: "restart" };
    return at.since === undefined
      ? readTranscriptPage(path, at.before)
      : readTranscriptSince(path, at.since);
  }

  /**
   * The transcript file Session `id`'s Claude Code last reported, once checked: null when it
   * reported none fit to read, undefined when tmux doesn't hold the Session.
   */
  async transcriptFile(id: string): Promise<string | null | undefined> {
    const reported = await this.tmux.reported(id);
    return reported && reportedTranscript(reported);
  }

  /**
   * Every Session tmux holds, having stored the conversation each one's Claude Code last
   * reported, so it outlives tmux (ADR 0026). k-factory's poll reads Sessions through this, and
   * so does anything about to rely on a Session's conversation. Reads run one at a time, so an
   * older read never lands after a newer one. It also keeps the plan's usage each status line
   * reported, then any stop on the rate limit, which goes by the readings (ticket 166).
   */
  held(): Promise<ReadonlyMap<string, HeldSession>> {
    const read = this.following.then(async () => {
      const held = await this.tmux.held();
      for (const [id, { conversation, transcript, conversationNotFound }] of held) {
        if (conversationNotFound) this.store.markConversationNotFound(id);
        const stored = this.store.conversationOf(id);
        if (
          stored !== undefined &&
          stored !== conversation &&
          isConversationId(conversation)
        ) {
          this.store.followConversation(id, conversation);
        }
        const path = reportedTranscript({ conversation, transcript });
        if (stored !== undefined && path !== null) {
          this.store.noteTranscript(id, conversation, path);
        }
      }
      for (const plan of this.newPlanReadings(held)) this.store.recordPlanReading(plan);
      for (const { limitedAt } of held.values()) {
        if (limitedAt !== null) this.store.recordRateLimitStop(limitedAt);
      }
      this.readOrder.set(held, ++this.reads);
      return held;
    });
    this.following = read.catch(() => {});
    return read;
  }

  /**
   * The plan readings in `held` that k-factory hasn't seen before, oldest first, so the newest
   * is recorded last and an older one still in a pane never wins back. Readings carry whole
   * seconds, so within a second they go by when k-factory first saw each. On the first look
   * after a start, which can't tell, only a reading newer than the kept one counts.
   */
  private newPlanReadings(held: ReadonlyMap<string, HeldSession>): PlanReading[] {
    const firstLook = this.planSeen === undefined;
    const before = this.planSeen ?? new Map<string, string>();
    const seen = new Map<string, string>();
    const fresh: PlanReading[] = [];
    for (const [id, { plan }] of held) {
      if (!plan) continue;
      const key = JSON.stringify(plan);
      seen.set(id, key);
      if (before.get(id) !== key) fresh.push(plan);
    }
    this.planSeen = seen;
    const kept = firstLook ? this.store.planUsage(Date.now()).readAt : null;
    // A stable sort keeps tmux's order within a second: a look sees them at the same moment.
    return fresh
      .filter((plan) => kept === null || plan.readAt > kept)
      .sort((a, b) => a.readAt - b.readAt);
  }

  async list(): Promise<Session[]> {
    const held = await this.held();
    const done = new Set(
      this.store
        .ideas()
        .filter((idea) => idea.doneAt !== null)
        .map((idea) => idea.id),
    );
    const closed = this.store.closedSessions();
    const notFound = this.store.conversationsNotFound();
    const carriedOn = this.store.limitsAnswered();
    const watches = this.store.sessionWatches();
    return this.store.sessions().map(({ conversationId: _, ...row }) => {
      const tmux = held.get(row.id);
      const state = tmux?.state ?? "stopped";
      return {
        ...row,
        state,
        attention: tmux?.attention ?? null,
        turn: tmux?.turn ?? null,
        finished: state !== "stopped" && row.ideaId !== null && done.has(row.ideaId),
        ending: endingOf(tmux, closed.has(row.id)),
        conversationNotFound: notFound.has(row.id),
        context: tmux?.context ?? null,
        carriedOnAfterLimitAt: carriedOn.get(row.id)?.at ?? null,
        carriedOnByItselfAt: watches.get(row.id)?.carriedOnByItselfAt ?? null,
        gaveUpCarryingOn:
          state !== "running" && (watches.get(row.id)?.gaveUpAt ?? null) !== null,
        promptTyped: tmux?.promptTyped ?? false,
      };
    });
  }

  /**
   * Carries on each Session the plan's limit stopped, once the limit has reset (ticket 656, ADR
   * 0062): sends it the Carry on after limit message, as Send does, after any Prompt still owed
   * to it. Each stop is answered once, noted before the send, so a poll during the send never
   * sends it twice. Nothing while the Host's Switch is off. Says whether it sent any.
   */
  async carryOnAfterLimit(
    held: ReadonlyMap<string, HeldSession>,
    now = Date.now(),
  ): Promise<boolean> {
    if (!this.store.settings().carryOnAfterLimit) return false;
    if (!limitHasReset(this.store.planLimit(), this.store.planUsage(now), now))
      return false;
    const answered = this.store.limitsAnswered();
    const typedInto = this.lastCarriedOnOpens();
    let sent = false;
    for (const [id, session] of held) {
      const stop = session.limitedAt;
      if (
        stop === null ||
        !carriesOnAfterLimit(session, answered.get(id)?.stop ?? null)
      ) {
        continue;
      }
      // A Move since the stop typed its Stage's Prompt in, which the message would send (ADR
      // 0006): the Owner has the Session again. The stop is noted to the second, so `>=`.
      if ((typedInto.get(id) ?? 0) >= stop) continue;
      this.store.answerLimit(id, stop, now);
      try {
        await this.sendMessage(id, CARRY_ON_AFTER_LIMIT);
        sent = true;
      } catch {
        // The Session ended or began Waiting meanwhile; its stop stays answered.
      }
    }
    return sent;
  }

  /**
   * Carries on each Session that stopped by itself (ADR 0068): one seen running, then seen
   * Exited or Stopped, that nobody closed and that didn't exit cleanly. Notes each running
   * Session's turn as it changes, so a Host restart is caught too. Each stop is answered once:
   * by Carry on, after the wait for its try; by giving up after three tries in a row; or by
   * leaving it alone. Nothing carries on while the Host's Switch is off. Says whether anything
   * changed that the Sessions show.
   */
  async carryOnAfterStop(
    held: ReadonlyMap<string, HeldSession>,
    now = Date.now(),
    tries: readonly number[] = CARRY_ON_TRIES_MS,
  ): Promise<boolean> {
    // One look at a time, at readings in order: an older reading would note an older turn.
    const order = this.readOrder.get(held) ?? this.reads;
    if (this.lookingAtStops || order < this.stopsSeenUpTo) return false;
    this.lookingAtStops = true;
    this.stopsSeenUpTo = order;
    try {
      return await this.lookAtStops(held, now, tries);
    } finally {
      this.lookingAtStops = false;
    }
  }

  private async lookAtStops(
    held: ReadonlyMap<string, HeldSession>,
    now: number,
    tries: readonly number[],
  ): Promise<boolean> {
    const on = this.store.settings().carryOnAfterStop;
    const watches = this.store.sessionWatches();
    const closed = this.store.closedSessions();
    const rows = this.store.sessions();
    let changed = false;
    for (const row of rows) {
      const watch = watches.get(row.id);
      if (!watch) continue;
      const pane = held.get(row.id);
      if (pane?.state === "running") {
        const turn = seenTurn(pane);
        if (!watch.seenRunning || watch.seenTurn !== turn || watch.stopSeenAt !== null)
          this.store.noteRunning(row.id, turn);
        continue;
      }
      if (!watch.seenRunning) continue;
      if (!on || closed.has(row.id) || !stoppedByItself(pane)) {
        this.store.answerStop(row.id);
        continue;
      }
      if (watch.stopSeenAt === null) {
        this.store.noteStopSeen(row.id, now);
        continue;
      }
      const attempt = nextTry(
        {
          carriedOnFrom: watch.carriedOnFrom,
          carryOnTry: watch.carryOnTry,
          createdAt: row.createdAt,
        },
        watch.stopSeenAt,
      );
      const wait = tries[attempt - 1];
      if (wait === undefined) {
        this.store.giveUpCarryingOn(row.id, now);
        changed = true;
        continue;
      }
      if (now < watch.stopSeenAt + wait) continue;
      this.store.answerStop(row.id);
      if (!this.mayCarryOnByItself(row, rows, held, watches)) continue;
      try {
        const sessionId = await this.carryOn(row.id, "");
        this.store.noteCarriedOnByItself(sessionId, row.id, attempt, now);
        // Its own failure leaves the new Session with the Prompt untyped, never the server down.
        this.sendCarryOn(sessionId, watch.seenTurn === "working").catch(() => {});
        changed = true;
      } catch {
        // Carry on refused it, as for a removed Stage or a missing folder: it stays stopped.
      }
    }
    return changed;
  }

  /**
   * Whether a stopped Session may carry on by itself: it reported a conversation or carried one
   * on, its Idea isn't
   * finished, and no Session for its Idea or Workspace opened after it runs, other than one that
   * carried on by itself or builds a Ticket beside it (ADR 0068): the Owner, or a Move, moved on.
   */
  private mayCarryOnByItself(
    row: SessionRow,
    rows: readonly SessionRow[],
    held: ReadonlyMap<string, HeldSession>,
    watches: ReadonlyMap<string, { carriedOnByItselfAt: number | null }>,
  ): boolean {
    // One that never reported a conversation was still starting, unless it carried one on.
    const carried = watches.get(row.id)?.carriedOnByItselfAt ?? null;
    if (carried === null && this.store.conversationsOf(row.id).length === 0) return false;
    if (row.ideaId !== null && this.store.idea(row.ideaId).doneAt !== null) return false;
    return !rows.some(
      (other) =>
        other.id !== row.id &&
        other.ideaId === row.ideaId &&
        other.workspaceId === row.workspaceId &&
        other.createdAt > row.createdAt &&
        other.ticket === null &&
        held.get(other.id)?.state === "running" &&
        watches.get(other.id)?.carriedOnByItselfAt === null,
    );
  }

  /**
   * Once Session `id`, carried on by itself, has reported its conversation: sends the Carry on
   * Prompt when Claude Code was at work when it stopped, as Send does, and otherwise types it,
   * unsent. A resume that found no conversation is only typed into (ADR 0068).
   */
  private async sendCarryOn(id: string, atWork: boolean): Promise<void> {
    await this.typing.get(id);
    await this.untilReported(id);
    if (this.closed) return;
    const pane = (await this.tmux.held()).get(id);
    if (pane?.state !== "running") return;
    if (atWork && !pane.conversationNotFound) {
      try {
        await this.sendMessage(id, CARRY_ON_PROMPT);
        return;
      } catch {
        // Waiting on a question meanwhile: the Prompt is typed instead.
      }
    }
    this.type(id, CARRY_ON_PROMPT);
  }

  /** When each Session last had a Stage's Prompt typed into it by a Move that carried it on. */
  private lastCarriedOnOpens(): ReadonlyMap<string, number> {
    const last = new Map<string, number>();
    for (const open of this.store.sessionOpens()) {
      if (open.carriedOn) last.set(open.sessionId, open.createdAt);
    }
    return last;
  }

  /**
   * Opens a Session for the Idea at its current Stage, by hand, and returns its id; or, with a
   * Ticket, one that builds that Ticket on its own.
   */
  async open(ideaId: string, request: OpenSessionRequest): Promise<string> {
    validate(request);
    if (request.ticket !== undefined) return this.openTicket(ideaId, request.ticket);
    return this.openAt(ideaId, request.policy);
  }

  /**
   * Builds one of the Idea's Tickets on its own (ticket 659, decision #653): a fresh Session at
   * the Idea's Build Stage, with that Stage's Launch options, in the Idea's worktree, and
   * `/implement #<ticket>` typed in, unsent (ADR 0006). The Idea stays where it is, and the open
   * isn't recorded as a Move's, so a Move still carries on the Idea's own conversation. Only an
   * open Ticket with no open blocker can be built.
   */
  async openTicket(ideaId: string, number: number): Promise<string> {
    const idea = this.store.idea(ideaId);
    const ticket = idea.tickets.find((each) => each.number === number);
    if (!ticket || ticket.done || ticket.waitingOn.length > 0) {
      throw new Refused(`Ticket #${number} isn't one the Idea can build now`);
    }
    const build = buildStage(this.store.stages(), this.store.flows(), idea.flowId);
    if (!build) throw new Refused("The Idea's Flow has no Build Stage");
    const folder = this.folderOf(idea.workspaceId);
    await this.held();
    return this.start(
      {
        owner: { ideaId, stageId: build.id, ticket: number },
        folder,
        worktree: await this.worktreeFor(ideaId, folder),
        launch: this.launchAt(build, idea.workspaceId),
        prompt: `/implement #${number}`,
        compaction: null,
      },
      { conversationId: randomUUID(), resume: false },
    );
  }

  /**
   * Opens or carries on the Idea's Session at its Stage by `policy`, records the open, and
   * returns the Session's id. A Move and opening by hand both come here. With `compactFirst`, a
   * carried-on conversation is compacted before the Prompt is typed (ticket 658); a fresh one
   * has nothing to compact.
   */
  async openAt(
    ideaId: string,
    policy: SessionPolicy,
    { compactFirst = false }: { compactFirst?: boolean } = {},
  ): Promise<string> {
    const idea = this.store.idea(ideaId);
    if (idea.stageId === null) {
      throw new Refused("Move the Idea onto the Pipeline before opening a Session");
    }
    const folder = this.folderOf(idea.workspaceId);
    const stage = this.store.stage(idea.stageId);
    await this.held();
    const flowStageIds =
      idea.flowId === null
        ? null
        : (this.store.flows().find((flow) => flow.id === idea.flowId)?.stageIds ?? []);
    const open = openToContinue(this.store.sessionOpens(), ideaId, flowStageIds);
    const last = open ? this.store.session(open.sessionId) : undefined;
    const carryingOn = policy === "continue" && last !== undefined;
    // Back at a Stage this conversation has been at, the Return Prompt points at what came
    // back rather than opening the Stage again (#101).
    const returning =
      carryingOn &&
      stage.returnPrompt !== "" &&
      this.store.conversationWasAt(last.conversationId, stage.id);
    const prompt = renderPrompt(returning ? stage.returnPrompt : stage.prompt, idea);
    const compaction = compactFirst && carryingOn ? compactFor(stage.name) : null;
    const opening: NewSession = {
      owner: { ideaId, stageId: stage.id },
      folder,
      worktree: await this.worktreeFor(ideaId, folder),
      launch: this.launchAt(stage, idea.workspaceId),
      prompt,
      compaction,
    };
    const recordOpen = (
      sessionId: string,
      carriedOn: boolean,
      conversationId: string,
    ): string => {
      this.store.addSessionOpen(
        { ideaId, sessionId, stageId: stage.id, carriedOn },
        conversationId,
      );
      return sessionId;
    };

    if (carryingOn) {
      const state = (await this.tmux.held()).get(last.id)?.state;
      if (state === "running") {
        if (compaction) this.compact(last.id, compaction);
        if (prompt !== "") this.type(last.id, prompt);
        return recordOpen(last.id, true, last.conversationId);
      }
      // The new Session carries on the conversation, so the Exited one's pane can go.
      if (state === "exited") await this.end(last.id);
      const resumed = await this.start(opening, {
        conversationId: last.conversationId,
        resume: true,
      });
      return recordOpen(resumed, false, last.conversationId);
    }
    // A fresh conversation, or `continue` with nothing to continue.
    const conversationId = randomUUID();
    const fresh = await this.start(
      { ...opening, compaction: null },
      { conversationId, resume: false },
    );
    return recordOpen(fresh, false, conversationId);
  }

  /**
   * Opens Skills setup's Workspace Session in the Workspace's folder (ticket 199), with
   * `/setup-matt-pocock-skills` typed in and not sent, and returns its id. While one runs it is
   * returned instead; an Exited one's pane is closed and setup starts afresh.
   */
  openSkillsSetup(workspaceId: string): Promise<string> {
    const under = this.settingUp.get(workspaceId);
    if (under) return under;
    const opening = this.openSkillsSetupNow(workspaceId).finally(() =>
      this.settingUp.delete(workspaceId),
    );
    this.settingUp.set(workspaceId, opening);
    return opening;
  }

  private async openSkillsSetupNow(workspaceId: string): Promise<string> {
    const folder = this.folderOf(workspaceId);
    const held = await this.held();
    for (const row of this.store.sessions()) {
      if (row.workspaceId !== workspaceId) continue;
      const state = held.get(row.id)?.state;
      if (state === "running") return row.id;
      if (state === "exited") await this.end(row.id);
    }
    // What needs no question goes in first, so the skill doesn't stop on it (ADR 0057).
    writeAgentsFile(folder);
    return this.start(
      {
        owner: { workspaceId },
        folder,
        worktree: null,
        launch: SKILLS_SETUP_LAUNCH,
        prompt: SKILLS_SETUP_PROMPT,
        compaction: null,
      },
      { conversationId: randomUUID(), resume: false },
    );
  }

  /**
   * Starts a new Session for an Idea at its Stage, or for a Workspace, in the Workspace's
   * folder, and records it.
   * `resume` carries on `conversationId`, or starts it when nothing was saved; otherwise a new
   * conversation starts with that id. The Prompt is typed in once Claude Code is ready; when
   * the Session is closed first, or k-factory restarts, it is not.
   */
  private async start(opening: NewSession, conversation: Conversation): Promise<string> {
    const id = randomUUID();
    const command = claudeCommand(
      this.claudeProgram,
      conversation,
      opening.launch,
      this.tmux.readyChannel(id),
      ownerStatusLine(this.claudeConfigDir, opening.folder),
      opening.worktree,
    );
    await this.tmux.createSession(id, opening.folder, command.program, command.args);
    try {
      this.store.addSession({
        id,
        ...opening.owner,
        conversationId: conversation.conversationId,
        launch: opening.launch,
      });
    } catch (error) {
      // Its Idea or Workspace was deleted while tmux started it: nothing may keep running
      // unrecorded (#779).
      await this.tmux.killSession(id);
      if (this.ownerIsGone(opening.owner))
        throw new NotFound("Deleted while its Session started");
      throw error;
    }
    this.typing.set(id, this.ready(id));
    if (opening.compaction) this.compact(id, opening.compaction);
    if (opening.prompt !== "") this.type(id, opening.prompt);
    return id;
  }

  private ownerIsGone(owner: SessionOwner): boolean {
    try {
      if ("workspaceId" in owner) this.store.workspace(owner.workspaceId);
      else this.store.idea(owner.ideaId);
      return false;
    } catch (error) {
      if (error instanceof NotFound) return true;
      throw error;
    }
  }

  /**
   * Waits for Session `id`'s Claude Code to report it is ready. A Claude Code that ends first
   * never will, so the wait is released once the Session stops running.
   */
  private async ready(id: string): Promise<void> {
    const watch = setInterval(async () => {
      if ((await this.tmux.held()).get(id)?.state !== "running")
        await this.tmux.release(id);
    }, 1000);
    this.watches.add(watch);
    try {
      await this.tmux.whenReady(id);
    } catch {
      // The tmux server is gone.
    } finally {
      clearInterval(watch);
      this.watches.delete(watch);
    }
  }

  /**
   * Types `prompt` into Session `id` after the Prompts before it, once it is ready. Never sent.
   * It is stored until then, so a restart still types it (#151).
   */
  private type(id: string, prompt: string): void {
    this.queue(id, {
      id: this.store.owePrompt(id, prompt),
      sessionId: id,
      text: prompt,
      compaction: null,
    });
  }

  /**
   * Sends `/compact` into Session `id` after the Prompts before it, and holds the Prompts after
   * it until Claude Code has finished compacting (ticket 658). Stored until then, as a Prompt is.
   */
  private compact(id: string, text: string): void {
    this.queue(id, {
      id: this.store.oweCompaction(id, text),
      sessionId: id,
      text,
      compaction: { sentAt: null },
    });
  }

  /**
   * Types an owed Prompt into its Session in its turn, or drops it if the Session stopped. A
   * Session this Instance didn't start is first waited on until it reports a conversation.
   */
  private queue(sessionId: string, owed: OwedPrompt): void {
    const before = this.typing.get(sessionId) ?? this.untilReported(sessionId);
    const typed = before.then(async () => {
      if (this.closed) return; // still owed: the next Instance types it
      const paste = this.typeOwed(owed);
      this.pasting.add(paste);
      await paste;
      this.pasting.delete(paste);
    });
    this.typing.set(sessionId, typed);
  }

  private async typeOwed(owed: OwedPrompt): Promise<void> {
    const { id, sessionId, text } = owed;
    try {
      if (owed.compaction) {
        if ((await this.compactNow(owed, owed.compaction)) === "closed") return;
      } else if ((await this.tmux.held()).get(sessionId)?.state === "running")
        await this.tmux.typePrompt(sessionId, text);
    } catch {
      // The Session ended; there is nothing to type into.
    }
    this.store.forgetOwedPrompt(id);
  }

  /**
   * Sends an owed `/compact` once the turn is the Owner's and nothing is Waiting, so it neither
   * queues behind work nor answers a dialog unseen, then waits until the pane's count of
   * compactions has moved past the one it was sent at. A compaction that never reports, as a
   * failed one doesn't, lets the Prompts after it go after `COMPACTING_MS`. "closed" when this
   * Instance stopped first: the next one carries on from what the store kept.
   */
  private async compactNow(
    { id, sessionId, text }: OwedPrompt,
    { sentAt }: { sentAt: number | null },
  ): Promise<"done" | "closed"> {
    let before = sentAt;
    while (before === null) {
      if (this.closed) return "closed";
      const held = (await this.tmux.held()).get(sessionId);
      if (held?.state !== "running") return "done";
      if (held.turn === "yours" && held.attention !== "waiting") {
        before = held.compactions;
        this.store.compactionSent(id, before);
        await this.tmux.sendMessage(sessionId, text);
      } else await new Promise((done) => setTimeout(done, POLL_MS));
    }
    const giveUpAt = Date.now() + COMPACTING_MS;
    while (Date.now() < giveUpAt) {
      if (this.closed) return "closed";
      const held = (await this.tmux.held()).get(sessionId);
      if (held?.state !== "running" || held.compactions > before) return "done";
      await new Promise((done) => setTimeout(done, POLL_MS));
    }
    return "done";
  }

  /**
   * Types the Prompts the Instance before this one still owed (#151), each once its Session
   * reports a conversation; dropped if the Session stopped. Called once, at start.
   */
  typeOwedPrompts(): void {
    for (const owed of this.store.owedPrompts()) this.queue(owed.sessionId, owed);
  }

  /**
   * Waits until Session `id` has reported a conversation, which its Claude Code does once it is
   * ready, or has stopped running. It reads tmux rather than the ready signal, which the
   * Instance before this one may have taken.
   */
  private async untilReported(id: string): Promise<void> {
    while (!this.closed) {
      const held = (await this.tmux.held()).get(id);
      if (held?.state !== "running" || held.conversation !== "") return;
      await new Promise((done) => setTimeout(done, 1000));
    }
  }

  /**
   * Stops typing for good, as the process ending would: called when k-factory stops. A paste
   * already under way finishes and is forgotten first, so the next Instance won't type it again.
   */
  async close(): Promise<void> {
    this.closed = true;
    for (const watch of this.watches) clearInterval(watch);
    this.watches.clear();
    await Promise.all(this.pasting);
  }

  /** Ends Session `id`'s tmux session, keeping its last conversation, and forgets its Prompts. */
  private async end(id: string): Promise<void> {
    await this.held();
    await this.tmux.killSession(id);
    this.store.closeSession(id);
    this.typing.delete(id);
    this.store.forgetOwedPrompts(id);
  }

  /** The Workspace's folder, refused with FolderMissing when it isn't on the Host. */
  private folderOf(workspaceId: string): string {
    const { folder } = this.store.workspace(workspaceId);
    if (!isFolder(folder)) throw new FolderMissing();
    return folder;
  }

  /** A Stage's Launch options in a Workspace, with the Workspace's overrides of it. */
  private launchAt(stage: Stage, workspaceId: string): LaunchOptions {
    return effectiveLaunchOptions(
      stage.launch,
      this.store.overrides(workspaceId)[stage.id],
    );
  }

  /** Starts a Session that resumes `conversationId` with `prompt`, the Carry on Prompt unless given, typed in. */
  private carryOnInto(
    opening: Omit<NewSession, "prompt" | "compaction">,
    conversationId: string,
    prompt = CARRY_ON_PROMPT,
  ): Promise<string> {
    return this.start(
      { ...opening, prompt, compaction: null },
      { conversationId, resume: true },
    );
  }

  /**
   * The Idea's worktree for a Session in `folder` (ticket 655, ADR 0061): the one it has, or, at
   * its first Session in a folder that can hold worktrees (`canHoldWorktrees`), a new name,
   * saved on the Idea, with the worktrees kept out of the checkout's untracked files. An Idea
   * that already had a Session keeps the folder, so Carry on finds its conversations where
   * Claude Code saved them; null means the folder.
   */
  private async worktreeFor(ideaId: string, folder: string): Promise<string | null> {
    const idea = this.store.idea(ideaId);
    if (idea.worktree) return idea.worktree;
    if (this.store.sessionOpens().some((open) => open.ideaId === ideaId)) return null;
    if (!(await canHoldWorktrees(folder))) return null;
    const name = worktreeName(idea);
    await excludeWorktrees(folder);
    this.store.setWorktree(ideaId, name);
    return name;
  }

  /**
   * Removes the Idea's worktree once no Session of it is running, when it holds nothing unsaved
   * (ticket 655): Finish calls it. Anything else stays, for Recover.
   */
  async settleWorktree(ideaId: string): Promise<void> {
    const idea = this.store.idea(ideaId);
    if (!idea.worktree) return;
    const held = await this.held();
    const running = this.store
      .sessions()
      .some((row) => row.ideaId === ideaId && held.get(row.id)?.state === "running");
    if (running) return;
    await removeIfSettled(this.store.workspace(idea.workspaceId).folder, idea.worktree);
  }

  /**
   * Carries on Session `id` once it has stopped running (#149, ADR 0026): a new Session at the
   * same Stage, or for the same Workspace, with the same Launch options and folder, resumes the
   * conversation it last reported, whatever the Stage's policy now says, and the Carry on Prompt
   * is typed in. The stopped one is closed, so it is carried on once. Returns the new Session's
   * id.
   */
  async carryOn(id: string, prompt = CARRY_ON_PROMPT): Promise<string> {
    const held = await this.held();
    if (held.get(id)?.state === "running") {
      throw new Refused("This Session is still running");
    }
    const row = this.store.session(id);
    const owner = ownerOf(row);
    const folder = this.folderOf(
      "workspaceId" in owner
        ? owner.workspaceId
        : this.store.idea(owner.ideaId).workspaceId,
    );
    if ("stageId" in owner) this.store.stage(owner.stageId); // throws if it has gone since
    // Closing it first is the claim: a second Carry on, from another Device, is refused.
    if (!this.store.closeSession(id)) {
      throw new Refused("This Session was closed or carried on already");
    }
    let sessionId: string;
    try {
      sessionId = await this.carryOnInto(
        {
          owner,
          folder,
          worktree:
            "ideaId" in owner ? this.store.idea(owner.ideaId).worktree || null : null,
          launch: row.launch,
        },
        row.conversationId,
        prompt,
      );
    } catch (error) {
      this.store.reopenSession(id); // nothing started: it can still be carried on
      throw error;
    }
    await this.end(id); // its dead pane, if tmux still holds one
    // Session opens make an Idea's History; a Workspace Session has none (ADR 0031).
    if ("ideaId" in owner) {
      this.store.addSessionOpen(
        { ideaId: owner.ideaId, sessionId, stageId: owner.stageId, carriedOn: false },
        row.conversationId,
      );
    }
    return sessionId;
  }

  /**
   * Carries on in `conversationId`, one the Idea had, in a new Session at the Idea's Stage with that
   * Stage's Launch options, and types the Carry on Prompt in (#152). Refused while a running
   * Session is in that conversation, as Claude Code would refuse it. Returns the new Session.
   */
  async carryOnIn(ideaId: string, conversationId: string): Promise<string> {
    const idea = this.store.idea(ideaId);
    const had = this.store
      .conversationsOfIdea(ideaId)
      .some((each) => each.conversationId === conversationId);
    if (!had) throw new NotFound("This Idea never had that conversation");
    if (idea.stageId === null) {
      throw new Refused(
        "Move the Idea onto the Pipeline, then carry on in one of its conversations",
      );
    }
    const folder = this.folderOf(idea.workspaceId);
    const held = await this.held();
    const inUse = this.store
      .sessions()
      .some(
        (row) =>
          row.ideaId === ideaId &&
          row.conversationId === conversationId &&
          held.get(row.id)?.state === "running",
      );
    if (inUse) {
      throw new Refused(
        "A running Session is in this conversation. Close it, then carry on here.",
      );
    }
    const stage = this.store.stage(idea.stageId);
    const sessionId = await this.carryOnInto(
      {
        owner: { ideaId, stageId: stage.id },
        folder,
        worktree: idea.worktree || null,
        launch: this.launchAt(stage, idea.workspaceId),
      },
      conversationId,
    );
    this.store.addSessionOpen(
      { ideaId, sessionId, stageId: stage.id, carriedOn: false },
      conversationId,
    );
    return sessionId;
  }

  /**
   * Sends the Owner's message from the Compose field into Session `id`'s Claude Code, as if
   * pasted into its terminal and Enter pressed (ticket 144). After any Prompt still owed to it,
   * so they arrive in order.
   */
  async sendMessage(id: string, text: string): Promise<void> {
    const after = await this.intoRunning(id, text);
    await this.whileRunning(id, () => this.tmux.sendMessage(id, after + text));
  }

  /**
   * Types a Compose field draft into Session `id`'s Claude Code input, unsent, as a Prompt is
   * (ticket 144, ADR-0006): the Owner finishes it in the Terminal view.
   */
  async typeDraft(id: string, text: string): Promise<void> {
    const after = await this.intoRunning(id, text);
    await this.whileRunning(id, () =>
      this.tmux.typePrompt(id, after + text, { draft: true }),
    );
  }

  /**
   * Runs `write` into Session `id`'s pane. A Session closed meanwhile is refused as a stopped
   * one is, not failed (#782).
   */
  private async whileRunning(id: string, write: () => Promise<void>): Promise<void> {
    try {
      await write();
    } catch (error) {
      if ((await this.tmux.held()).get(id)?.state === "running") throw error;
      throw new Refused(STOPPED);
    }
  }

  /**
   * Checks that `text` can go into Session `id` now, once its owed Prompts have gone in: its
   * Claude Code runs and isn't Waiting. Returns what goes before it: a blank line while a Prompt
   * k-factory typed still waits unsent, so the text goes under it, not glued on (ticket 668).
   */
  private async intoRunning(id: string, text: string): Promise<string> {
    if (text.trim() === "") throw new RangeError("A message needs text");
    this.store.session(id); // throws if there is no such Session
    const held = (await this.tmux.held()).get(id);
    if (held?.state === "exited") {
      throw new Refused(
        "Claude Code has exited in this Session. Carry on to pick up the conversation where it left off.",
      );
    }
    if (held?.state !== "running") throw new Refused(STOPPED);
    // While Waiting, Claude Code shows a permission or question dialog rather than its input,
    // and the paste and Enter could answer it unseen (spec 140 stories 25 and 26).
    if (held.attention === "waiting") {
      throw new Refused(
        "Claude Code is asking something. Answer it in the terminal first, then send again.",
      );
    }
    await this.typing.get(id);
    // Read again once owed Prompts are in: one may have been typed meanwhile.
    return (await this.tmux.held()).get(id)?.promptTyped ? "\n\n" : "";
  }

  async stop(sessionId: string): Promise<void> {
    this.store.session(sessionId);
    await this.end(sessionId);
  }

  /**
   * Ends every Session of these Ideas, running or exited. Their rows stay, so Continue can
   * carry on their conversations, until the Ideas themselves are deleted.
   */
  async endForIdeas(ideaIds: ReadonlySet<string>): Promise<void> {
    for (const row of this.store.sessions()) {
      if (row.ideaId !== null && ideaIds.has(row.ideaId)) await this.end(row.id);
    }
  }

  /** Ends every Workspace Session of Workspace `workspaceId`, running or exited (ADR 0031). */
  async endForWorkspace(workspaceId: string): Promise<void> {
    for (const row of this.store.sessions()) {
      if (row.workspaceId === workspaceId) await this.end(row.id);
    }
  }
}

/** Whom a Session belongs to: an Idea at a Stage, or a Workspace (ADR 0031). */
type SessionOwner =
  { ideaId: string; stageId: string; ticket?: number } | { workspaceId: string };

function ownerOf(row: SessionRow): SessionOwner {
  if (row.workspaceId !== null) return { workspaceId: row.workspaceId };
  if (row.ideaId === null || row.stageId === null) {
    throw new Error(`Session ${row.id} belongs to nobody`);
  }
  return { ideaId: row.ideaId, stageId: row.stageId };
}

/**
 * The `/compact` a Move onto `stageName` sends first (ticket 658, ADR 0063): what that Stage needs
 * to keep of the conversation.
 */
function compactFor(stageName: string): string {
  return `/compact Keep what the ${stageName} Stage needs: the decisions made, the open questions and the Issue.`;
}

/** How often an owed `/compact` looks at its pane. */
const POLL_MS = 250;

/** How long the Prompts after a `/compact` wait for it to report, before they go anyway. */
const COMPACTING_MS = 5 * 60_000;

interface NewSession {
  owner: SessionOwner;
  /** The Workspace's folder, where the Session's pane starts. */
  folder: string;
  /** The Idea's worktree, which Claude Code makes or enters from `folder` (ticket 655). */
  worktree: string | null;
  launch: LaunchOptions;
  prompt: string;
  /** A `/compact` to send before the Prompt (ticket 658), or null. */
  compaction: string | null;
}

function validate(request: OpenSessionRequest): void {
  if (typeof request !== "object" || request === null) {
    throw new RangeError("The request must be a JSON object with a policy");
  }
  if (!isSessionPolicy(request.policy))
    throw new RangeError("policy must be fresh or continue");
  if (
    request.ticket !== undefined &&
    !(Number.isInteger(request.ticket) && request.ticket > 0)
  ) {
    throw new RangeError("A Ticket is named by its issue number");
  }
}

/** Why a Session is no longer running, from what tmux holds and whether it was closed (#149). */
function endingOf(held: HeldSession | undefined, closed: boolean): SessionEnding | null {
  if (held?.state === "running") return null;
  if (held?.exit) return { kind: "exited", ...held.exit };
  return closed ? { kind: "closed" } : { kind: "stopped" };
}
