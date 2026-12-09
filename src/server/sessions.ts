/**
 * Opening a Claude Session for an Idea at its Stage, with the Stage's Launch options and the
 * Workspace's Overrides. A `fresh` open starts a new Claude conversation. A `continue` open
 * carries on the Idea's last conversation: in its Session when that is still running, or
 * resumed in a new Session when it has stopped. Either way the Stage's Prompt, filled in for
 * the Idea, is typed into Claude Code's input once it is ready, and never sent (ADR-0006).
 */
import { randomUUID } from "node:crypto";
import type { MoveResponse, OpenSessionRequest, Session } from "../shared/api.ts";
import { effectiveLaunchOptions, type LaunchOptions } from "../shared/launch-options.ts";
import { isSessionPolicy, renderPrompt, type SessionPolicy } from "../shared/pipeline.ts";
import { type Conversation, claudeCommand } from "./claude-launch.ts";
import { isFolder } from "./folders.ts";
import type { Store } from "./store.ts";
import type { TmuxDriver } from "./tmux.ts";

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

  constructor(store: Store, tmux: TmuxDriver, claudeProgram: string) {
    this.store = store;
    this.tmux = tmux;
    this.claudeProgram = claudeProgram;
  }

  async list(): Promise<Session[]> {
    const states = await this.tmux.sessionStates();
    return this.store.sessions().map(({ conversationId: _, ...row }) => ({
      ...row,
      state: states.get(row.id) ?? "stopped",
    }));
  }

  /**
   * Moves an Idea to a Stage, or to the Idea queue with null. A Move onto or along the
   * Pipeline opens or carries on the Idea's Session according to the target Stage's Session
   * policy, through the same code as opening by hand. A Move never stops a Session. A Move to
   * the queue, or to the Stage the Idea is in, opens nothing; nor does one whose Workspace's
   * folder is missing, though the Idea still moves.
   */
  async move(ideaId: string, to: string | null): Promise<MoveResponse> {
    const before = this.store.idea(ideaId);
    const idea = this.store.moveIdea(ideaId, to);
    if (to === null || before.stageId === to) return { idea, sessionId: null };
    try {
      const sessionId = await this.openAtStage(ideaId, this.store.stage(to).policy);
      return { idea, sessionId };
    } catch (error) {
      if (error instanceof FolderMissing) return { idea, sessionId: null };
      throw error;
    }
  }

  /** Opens a Session for the Idea at its current Stage, by hand, and returns its id. */
  async open(ideaId: string, request: OpenSessionRequest): Promise<string> {
    validate(request);
    return this.openAtStage(ideaId, request.mode);
  }

  /** Opens or carries on the Idea's Session at its Stage, records the open, and returns it. */
  private async openAtStage(ideaId: string, policy: SessionPolicy): Promise<string> {
    const idea = this.store.idea(ideaId);
    if (idea.stageId === null) {
      throw new Refused("Move the Idea onto the Pipeline before opening a Session");
    }
    const workspace = this.store.workspace(idea.workspaceId);
    if (!isFolder(workspace.folder)) {
      throw new FolderMissing("The Workspace's folder is missing");
    }
    const stage = this.store.stage(idea.stageId);
    const prompt = renderPrompt(stage.prompt, idea);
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
    const last = this.store.lastSession(ideaId);
    const recordOpen = (sessionId: string, carriedOn: boolean): string => {
      this.store.addSessionOpen({ ideaId, sessionId, stageId: stage.id, carriedOn });
      return sessionId;
    };

    if (policy === "continue" && last) {
      const state = (await this.tmux.sessionStates()).get(last.id);
      if (state === "running") {
        if (prompt !== "") this.type(last.id, prompt);
        return recordOpen(last.id, true);
      }
      // The new Session carries on the conversation, so the Exited one's pane can go.
      if (state === "exited") await this.end(last.id);
      const resumed = await this.start(opening, {
        conversationId: last.conversationId,
        resume: true,
      });
      return recordOpen(resumed, false);
    }
    // A fresh conversation, or `continue` with nothing to continue.
    const fresh = await this.start(opening, {
      conversationId: randomUUID(),
      resume: false,
    });
    return recordOpen(fresh, false);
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

  /** Ends Session `id`'s tmux session and forgets its Prompts. */
  private async end(id: string): Promise<void> {
    await this.tmux.killSession(id);
    this.typing.delete(id);
  }

  async stop(sessionId: string): Promise<void> {
    this.store.session(sessionId);
    await this.end(sessionId);
  }

  /** Ends every Session of these Ideas, running or exited, before their rows are deleted. */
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
    throw new RangeError("The request must be a JSON object with a mode");
  }
  if ("prompt" in request || "launch" in request) {
    throw new RangeError("The Prompt and Launch options come from the Stage");
  }
  if (!isSessionPolicy(request.mode))
    throw new RangeError("mode must be fresh or continue");
}
