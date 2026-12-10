/**
 * Opening a Claude Session for an Idea at its Stage, with the Stage's Launch options and the
 * Workspace's Overrides. A `fresh` open starts a new Claude conversation. A `continue` open
 * carries on the Idea's last conversation: in its Session when that is still running, or
 * in a new Session when it has Stopped. Either way the Stage's Prompt, or its Return Prompt
 * when that conversation has been at the Stage before, filled in for the Idea, is typed into
 * Claude Code's input once it is ready, and never sent (ADR-0006).
 */
import { randomUUID } from "node:crypto";
import type { OpenSessionRequest, Session } from "../shared/api.ts";
import { effectiveLaunchOptions, type LaunchOptions } from "../shared/launch-options.ts";
import { isSessionPolicy, renderPrompt, type SessionPolicy } from "../shared/pipeline.ts";
import type { TranscriptPage } from "../shared/transcript.ts";
import { type Conversation, claudeCommand } from "./claude-launch.ts";
import { isFolder } from "./folders.ts";
import type { Store } from "./store.ts";
import type { HeldSession, TmuxDriver } from "./tmux.ts";
import {
  isConversationId,
  readTranscriptPage,
  reportedTranscript,
} from "./transcript.ts";

export class Refused extends Error {}

/** The Workspace's folder is gone, so no Session can open in it. */
export class FolderMissing extends Refused {}

export class Sessions {
  private readonly store: Store;
  private readonly tmux: TmuxDriver;
  private readonly claudeProgram: string;
  /**
   * For each Session this server started, when the next Prompt can be typed into it: once its
   * Claude Code is ready and every Prompt before it has gone in, so Prompts arrive in order.
   * A Session started before a restart has no entry and counts as ready.
   */
  private readonly typing = new Map<string, Promise<void>>();
  /** The last read of what tmux holds, so reads follow conversations in the order they ran. */
  private following: Promise<unknown> = Promise.resolve();

  constructor(store: Store, tmux: TmuxDriver, claudeProgram: string) {
    this.store = store;
    this.tmux = tmux;
    this.claudeProgram = claudeProgram;
  }

  /**
   * A page of the Transcript of the conversation Session `id` runs now (#141): the latest, or
   * the one `before` a cursor. Undefined when tmux doesn't hold the Session.
   */
  async transcript(id: string, before?: string): Promise<TranscriptPage | undefined> {
    const reported = await this.tmux.reported(id);
    if (!reported) return undefined;
    const path = reportedTranscript(reported);
    return path === null ? { status: "restart" } : readTranscriptPage(path, before);
  }

  /**
   * Every Session tmux holds, having stored the conversation each one's Claude Code last
   * reported, so it outlives tmux (ADR 0026). k-factory's poll reads Sessions through this, and
   * so does anything about to rely on a Session's conversation. Reads run one at a time, so an
   * older read never lands after a newer one.
   */
  held(): Promise<ReadonlyMap<string, HeldSession>> {
    const read = this.following.then(async () => {
      const held = await this.tmux.held();
      for (const [id, { conversation }] of held) {
        const stored = this.store.conversationOf(id);
        if (
          stored !== undefined &&
          stored !== conversation &&
          isConversationId(conversation)
        ) {
          this.store.followConversation(id, conversation);
        }
      }
      return held;
    });
    this.following = read.catch(() => {});
    return read;
  }

  async list(): Promise<Session[]> {
    const held = await this.held();
    const done = new Set(
      this.store
        .ideas()
        .filter((idea) => idea.doneAt !== null)
        .map((idea) => idea.id),
    );
    return this.store.sessions().map(({ conversationId: _, ...row }) => {
      const { state, attention } = held.get(row.id) ?? {
        state: "stopped",
        attention: null,
      };
      return {
        ...row,
        state,
        attention,
        finished: state !== "stopped" && done.has(row.ideaId),
      };
    });
  }

  /** Opens a Session for the Idea at its current Stage, by hand, and returns its id. */
  async open(ideaId: string, request: OpenSessionRequest): Promise<string> {
    validate(request);
    return this.openAt(ideaId, request.policy);
  }

  /**
   * Opens or carries on the Idea's Session at its Stage by `policy`, records the open, and
   * returns the Session's id. A Move and opening by hand both come here.
   */
  async openAt(ideaId: string, policy: SessionPolicy): Promise<string> {
    const idea = this.store.idea(ideaId);
    if (idea.stageId === null) {
      throw new Refused("Move the Idea onto the Pipeline before opening a Session");
    }
    const workspace = this.store.workspace(idea.workspaceId);
    if (!isFolder(workspace.folder)) {
      throw new FolderMissing("The Workspace's folder is missing");
    }
    const stage = this.store.stage(idea.stageId);
    await this.held();
    const last = this.store.sessionToContinue(ideaId, idea.flowId);
    const carryingOn = policy === "continue" && last !== undefined;
    // Back at a Stage this conversation has been at, the Return Prompt points at what came
    // back rather than opening the Stage again (#101).
    const returning =
      carryingOn &&
      stage.returnPrompt !== "" &&
      this.store.conversationWasAt(last.conversationId, stage.id);
    const prompt = renderPrompt(returning ? stage.returnPrompt : stage.prompt, idea);
    const opening: NewSession = {
      ideaId,
      stageId: stage.id,
      folder: workspace.folder,
      launch: effectiveLaunchOptions(
        stage.launch,
        this.store.overrides(workspace.id)[stage.id],
      ),
      prompt,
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
      const state = (await this.tmux.sessionStates()).get(last.id);
      if (state === "running") {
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
    const fresh = await this.start(opening, { conversationId, resume: false });
    return recordOpen(fresh, false, conversationId);
  }

  /**
   * Starts a new Session for an Idea at its Stage, in its Workspace's folder, and records it.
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
    );
    await this.tmux.createSession(id, opening.folder, command.program, command.args);
    this.store.addSession({
      id,
      ideaId: opening.ideaId,
      stageId: opening.stageId,
      conversationId: conversation.conversationId,
      launch: opening.launch,
    });
    this.typing.set(id, this.ready(id));
    if (opening.prompt !== "") this.type(id, opening.prompt);
    return id;
  }

  /**
   * Waits for Session `id`'s Claude Code to report it is ready. A Claude Code that ends first
   * never will, so the wait is released once the Session stops running.
   */
  private async ready(id: string): Promise<void> {
    const watch = setInterval(async () => {
      if (!(await this.tmux.isRunning(id))) await this.tmux.release(id);
    }, 1000);
    try {
      await this.tmux.whenReady(id);
    } catch {
      // The tmux server is gone.
    } finally {
      clearInterval(watch);
    }
  }

  /** Types `prompt` into Session `id` after the Prompts before it, once it is ready. Never sent. */
  private type(id: string, prompt: string): void {
    const typed = (this.typing.get(id) ?? Promise.resolve()).then(async () => {
      try {
        if (await this.tmux.isRunning(id)) await this.tmux.typePrompt(id, prompt);
      } catch {
        // The Session ended; there is nothing to type into.
      }
    });
    this.typing.set(id, typed);
  }

  /** Ends Session `id`'s tmux session, keeping its last conversation, and forgets its Prompts. */
  private async end(id: string): Promise<void> {
    await this.held();
    await this.tmux.killSession(id);
    this.typing.delete(id);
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
      if (ideaIds.has(row.ideaId)) await this.end(row.id);
    }
  }
}

/** What a new Session is started with. */
interface NewSession {
  ideaId: string;
  stageId: string;
  folder: string;
  launch: LaunchOptions;
  prompt: string;
}

function validate(request: OpenSessionRequest): void {
  if (typeof request !== "object" || request === null) {
    throw new RangeError("The request must be a JSON object with a policy");
  }
  if ("prompt" in request || "launch" in request) {
    throw new RangeError("The Prompt and Launch options come from the Stage");
  }
  if (!isSessionPolicy(request.policy))
    throw new RangeError("policy must be fresh or continue");
}
