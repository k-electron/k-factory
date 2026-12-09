/**
 * Opening a Claude Session for an Idea at its Stage, with the Stage's Launch options and the
 * Workspace's Overrides. A `fresh` open starts a new Claude conversation. A `continue` open
 * carries on the Idea's last conversation: in its Session when that is still running, or
 * resumed in a new Session when it has stopped. Either way the Stage's Prompt, filled in for
 * the Idea, is typed into Claude Code's input once it is ready, and never sent (ADR-0006).
 */
import { randomUUID } from "node:crypto";
import type { OpenSessionRequest, Session } from "../shared/api.ts";
import { effectiveLaunchOptions, type LaunchOptions } from "../shared/launch-options.ts";
import { isSessionPolicy, renderPrompt } from "../shared/pipeline.ts";
import { type Conversation, claudeCommand } from "./claude-launch.ts";
import { isFolder } from "./folders.ts";
import type { Store } from "./store.ts";
import type { TmuxDriver } from "./tmux.ts";

export class Refused extends Error {}

export class Sessions {
  private readonly store: Store;
  private readonly tmux: TmuxDriver;
  private readonly claudeProgram: string;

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

  /** Opens a Session for the Idea at its current Stage, and returns its id. */
  async open(ideaId: string, request: OpenSessionRequest): Promise<string> {
    validate(request);
    const idea = this.store.idea(ideaId);
    if (idea.stageId === null) {
      throw new Refused("Move the Idea onto the Pipeline before opening a Session");
    }
    const workspace = this.store.workspace(idea.workspaceId);
    if (!isFolder(workspace.folder)) {
      throw new Refused("The Workspace's folder is missing");
    }
    const stage = this.store.stage(idea.stageId);
    const prompt = renderPrompt(stage.prompt, idea);
    const opening: Opening = {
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

    if (request.mode === "continue" && last) {
      const state = (await this.tmux.sessionStates()).get(last.id);
      if (state === "running") {
        if (prompt !== "") await this.tmux.typePrompt(last.id, prompt);
        return last.id;
      }
      // The new Session carries on the conversation, so the Exited one's pane can go.
      if (state === "exited") await this.tmux.killSession(last.id);
      return this.start(opening, { conversationId: last.conversationId, resume: true });
    }
    // A fresh conversation, or `continue` with nothing to continue.
    return this.start(opening, { conversationId: randomUUID(), resume: false });
  }

  /**
   * Starts a new Session for an Idea at its Stage, in its Workspace's folder, and records it.
   * `resume` carries on `conversationId`, or starts it when nothing was saved; otherwise a new
   * conversation starts with that id. The Prompt is typed in once Claude Code is ready; when
   * the Session is closed first, or k-factory restarts, it is not.
   */
  private async start(opening: Opening, conversation: Conversation): Promise<string> {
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
    if (opening.prompt !== "") void this.typeWhenReady(id, opening.prompt);
    return id;
  }

  private async typeWhenReady(id: string, prompt: string): Promise<void> {
    try {
      await this.tmux.whenReady(id);
      if ((await this.tmux.sessionStates()).get(id) === "running") {
        await this.tmux.typePrompt(id, prompt);
      }
    } catch {
      // The tmux server is gone; there is nothing to type into.
    }
  }

  async stop(sessionId: string): Promise<void> {
    this.store.session(sessionId);
    await this.tmux.killSession(sessionId);
  }

  /** Ends every Session of these Ideas, running or exited, before their rows are deleted. */
  async endForIdeas(ideaIds: ReadonlySet<string>): Promise<void> {
    for (const row of this.store.sessions()) {
      if (ideaIds.has(row.ideaId)) await this.tmux.killSession(row.id);
    }
  }
}

/** What a new Session is opened with. */
interface Opening {
  ideaId: string;
  stageId: string;
  folder: string;
  launch: LaunchOptions;
  prompt: string;
}

function validate(request: OpenSessionRequest): void {
  if (typeof request !== "object" || request === null) {
    throw new RangeError("mode is required");
  }
  if ("prompt" in request || "launch" in request) {
    throw new RangeError("The Prompt and Launch options come from the Stage");
  }
  if (!isSessionPolicy(request.mode))
    throw new RangeError("mode must be fresh or continue");
}
