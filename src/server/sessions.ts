/**
 * Opening a Claude Session for an Idea at its Stage. The owner reviews the Prompt and the
 * Launch options first; this fires them. A `fresh` open starts a new Claude conversation. A
 * `continue` open carries on the Idea's last conversation: typed into its Session when that
 * is still running, or resumed in a new Session when it has stopped.
 */
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import type { OpenSessionRequest, Session } from "../shared/api.ts";
import {
  isLaunchChoice,
  LAUNCH_OPTION_NAMES,
  launchFlags,
} from "../shared/launch-options.ts";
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
    const running = await this.tmux.running();
    return this.store.sessions().map(({ conversationId: _, ...row }) => ({
      ...row,
      running: running.has(row.id),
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
    if (!existsSync(workspace.folder)) {
      throw new Refused("The Workspace's folder is missing");
    }
    const prompt = request.prompt.trim();
    const last = this.store.lastSession(ideaId);

    if (request.mode === "continue" && last) {
      if (await this.tmux.isRunning(last.id)) {
        if (prompt !== "") await this.tmux.sendPrompt(last.id, prompt);
        return last.id;
      }
      const id = randomUUID();
      await this.tmux.createSession(id, workspace.folder, this.claudeProgram, [
        "--resume",
        last.conversationId,
        ...launchFlags(request.launch),
        ...(prompt === "" ? [] : [prompt]),
      ]);
      this.store.addSession({
        id,
        ideaId,
        stageId: idea.stageId,
        conversationId: last.conversationId,
        launch: request.launch,
      });
      return id;
    }

    // A fresh conversation, or `continue` with nothing to continue.
    const id = randomUUID();
    const conversationId = randomUUID();
    await this.tmux.createSession(id, workspace.folder, this.claudeProgram, [
      "--session-id",
      conversationId,
      ...launchFlags(request.launch),
      ...(prompt === "" ? [] : [prompt]),
    ]);
    this.store.addSession({
      id,
      ideaId,
      stageId: idea.stageId,
      conversationId,
      launch: request.launch,
    });
    return id;
  }

  async stop(sessionId: string): Promise<void> {
    this.store.session(sessionId);
    await this.tmux.killSession(sessionId);
  }

  /** Ends every running Session of these Ideas, before their rows are deleted. */
  async endForIdeas(ideaIds: ReadonlySet<string>): Promise<void> {
    for (const row of this.store.sessions()) {
      if (ideaIds.has(row.ideaId)) await this.tmux.killSession(row.id);
    }
  }
}

function validate(request: OpenSessionRequest): void {
  if (typeof request?.prompt !== "string") throw new RangeError("prompt is required");
  if (request.mode !== "fresh" && request.mode !== "continue") {
    throw new RangeError("mode must be fresh or continue");
  }
  for (const option of LAUNCH_OPTION_NAMES) {
    if (!isLaunchChoice(option, request.launch?.[option])) {
      throw new RangeError(`Bad ${option}`);
    }
  }
}
