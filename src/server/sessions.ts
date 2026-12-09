/**
 * Opening a Claude Session for an Idea at its Stage. The owner reviews the Prompt and the
 * Launch options first; this fires them. A `fresh` open starts a new Claude conversation. A
 * `continue` open carries on the Idea's last conversation: typed into its Session when that
 * is still running, or resumed in a new Session when it has stopped.
 */
import { randomUUID } from "node:crypto";
import type { OpenSessionRequest, Session } from "../shared/api.ts";
import { assertLaunchOptions } from "../shared/launch-options.ts";
import { isSessionPolicy } from "../shared/pipeline.ts";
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
    const prompt = request.prompt.trim();
    const last = this.store.lastSession(ideaId);

    if (request.mode === "continue" && last) {
      const state = (await this.tmux.sessionStates()).get(last.id);
      if (state === "running") {
        if (prompt !== "") await this.tmux.sendPrompt(last.id, prompt);
        return last.id;
      }
      // The new Session carries on the conversation, so the Exited one's pane can go.
      if (state === "exited") await this.tmux.killSession(last.id);
      return this.start(
        { ideaId, stageId: idea.stageId, folder: workspace.folder },
        request,
        prompt,
        {
          conversationId: last.conversationId,
          resume: true,
        },
      );
    }
    // A fresh conversation, or `continue` with nothing to continue.
    return this.start(
      { ideaId, stageId: idea.stageId, folder: workspace.folder },
      request,
      prompt,
      {
        conversationId: randomUUID(),
        resume: false,
      },
    );
  }

  /**
   * Starts a new Session for an Idea at its Stage, in its Workspace's folder, and records it.
   * `resume` carries on `conversationId`, or starts it when nothing was saved; otherwise a new
   * conversation starts with that id.
   */
  private async start(
    { ideaId, stageId, folder }: { ideaId: string; stageId: string; folder: string },
    request: OpenSessionRequest,
    prompt: string,
    conversation: Conversation,
  ): Promise<string> {
    const id = randomUUID();
    const command = claudeCommand(
      this.claudeProgram,
      conversation,
      request.launch,
      prompt,
    );
    await this.tmux.createSession(id, folder, command.program, command.args);
    this.store.addSession({
      id,
      ideaId,
      stageId,
      conversationId: conversation.conversationId,
      launch: request.launch,
    });
    return id;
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

function validate(request: OpenSessionRequest): void {
  if (typeof request?.prompt !== "string") throw new RangeError("prompt is required");
  if (!isSessionPolicy(request.mode))
    throw new RangeError("mode must be fresh or continue");
  assertLaunchOptions(request.launch);
}
