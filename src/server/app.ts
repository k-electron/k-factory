/** The HTTP API. Every route sits behind the access guard (`server.ts`). */

import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { basename, isAbsolute, resolve } from "node:path";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import type {
  AppState,
  ComposeRequest,
  HostSettings,
  Idea,
  OpenSessionRequest,
  OpenSessionResponse,
  RecoverView,
  RouteChange,
  SavedToBranch,
  StageChange,
  VersionInfo,
  Workspace,
} from "../shared/api.ts";
import { HEARTBEAT_MS, isNotAppliedField } from "../shared/api.ts";
import {
  assertLaunchOptions,
  assertLaunchOverrides,
  type LaunchOptions,
} from "../shared/launch-options.ts";
import { isSessionPolicy } from "../shared/pipeline.ts";
import { isRead } from "./access-guard.ts";
import type { Changes } from "./changes.ts";
import { type FolderBrowser, isFolder } from "./folders.ts";
import { worktreeFolder } from "./idea-worktree.ts";
import type { IssueSync } from "./issue-sync.ts";
import type { Finishing, Moves } from "./moves.ts";
import { rescueBranch, saveToBranch, unsavedWork } from "./recover.ts";
import { pastTranscriptPage, recoveredConversation } from "./recover-conversations.ts";
import type { Sessions } from "./sessions.ts";
import { setupSkillInstalled, skillsSetup } from "./skills-setup.ts";
import { mountStatic } from "./static.ts";
import { NotFound, Refused, type Store } from "./store.ts";
import type { TranscriptWatches } from "./transcript-watch.ts";
import type { Updater } from "./updater.ts";
import { decisionLabel } from "./wayfinder.ts";
import { triageLabelsNamed } from "./workspace-setup.ts";

interface AppDeps {
  store: Store;
  sessions: Sessions;
  moves: Moves;
  issues: IssueSync;
  changes: Changes;
  webDir?: string;
  /** What the Host runs and how its last update went (#8). */
  version: () => VersionInfo;
  /** Follows a Session's Transcript while a Device reads it (ticket 143). */
  transcripts?: TranscriptWatches;
  /** How often a quiet changes stream says `heartbeat`; HEARTBEAT_MS unless a test says. */
  heartbeatMs?: number;
  /**
   * The Owner's Claude Code config folder, where the skills setup skill is looked for (ticket
   * 198). Without it no skill is found, so no Workspace offers setup.
   */
  claudeConfigDir?: string;
  /** The Host's folders under Home, for picking a new Workspace's folder (ticket 7). */
  folders: FolderBrowser;
  /** Starts an update run now (ticket 390); absent where the Host has none to start. */
  updater?: Updater;
}

export function createApp({
  store,
  sessions,
  moves,
  issues,
  changes,
  webDir,
  version,
  transcripts,
  heartbeatMs = HEARTBEAT_MS,
  claudeConfigDir,
  folders,
  updater,
}: AppDeps): Hono {
  const app = new Hono();

  app.onError((error, c) => {
    if (error instanceof NotFound) return c.json({ error: error.message }, 404);
    if (error instanceof Refused) return c.json({ error: error.message }, 409);
    if (error instanceof RangeError || error instanceof SyntaxError) {
      return c.json({ error: error.message }, 400);
    }
    console.error(error);
    return c.json({ error: "Internal error" }, 500);
  });

  // Every change goes through here, so every Device hears of it. A refusal (4xx) changed
  // nothing; a failure (5xx) may have come after a change, such as a Move whose Session then
  // failed to open, so the Devices refetch.
  app.use("/api/*", async (c, next) => {
    await next();
    const refused = c.res.status >= 400 && c.res.status < 500;
    if (!isRead(c.req.method) && !refused) changes.notify();
  });

  app.get("/api/health", (c) => c.json({ ok: true }));

  app.get("/api/version", (c) => c.json(version()));

  // Update now (ticket 390): asks the Host's service manager for the hourly update's run, and
  // answers once asked.
  app.post("/api/update", async (c) => {
    if (updater === undefined) throw new NotFound("This Host has no update to start");
    if (version().updating !== null) throw new Refused("An update is already running");
    try {
      await updater.start();
    } catch (error) {
      throw new Refused(`The update didn't start: ${(error as Error).message}`);
    }
    return c.body(null, 202);
  });

  app.get("/api/state", async (c) => {
    // Read once per state, and each folder's marks each time, so setup done in a Session shows
    // at the next state without a restart.
    const skillInstalled =
      claudeConfigDir !== undefined && setupSkillInstalled(claudeConfigDir);
    const state: AppState = {
      workspaces: store.workspaces().map(
        (row): Workspace => ({
          ...row,
          missing: !isFolder(row.folder),
          skillsSetup: skillsSetup(
            row.folder,
            skillInstalled,
            store.skillsSetupDeclined(row.id),
          ),
          overrides: store.overrides(row.id),
          ...store.workspaceSync(row.id),
        }),
      ),
      stages: store.stages(),
      flows: store.flows(),
      ideas: store.ideas(),
      sessions: await sessions.list(),
      moves: store.moves(),
      sessionOpens: store.sessionOpens(),
      // After the Sessions, whose read keeps the newest plan reading.
      plan: store.planUsage(Date.now()),
      settings: store.settings(),
    };
    return c.json(state);
  });

  // The Host's own settings: whether to carry on after the plan's limit (ticket 656) and after a
  // Session stops by itself (ADR 0068). Each one given is changed; the others are kept.
  app.put("/api/settings", async (c) => {
    const body = await c.req.json<Record<string, unknown>>();
    const changes: Partial<HostSettings> = {};
    for (const name of ["carryOnAfterLimit", "carryOnAfterStop"] as const) {
      if (!(name in body)) continue;
      const value = body[name];
      if (typeof value !== "boolean") throw new RangeError("A setting is on or off");
      changes[name] = value;
    }
    if (Object.keys(changes).length === 0) throw new RangeError("No setting to change");
    store.setSettings(changes);
    return c.json(store.settings());
  });

  // `changed` when the state may have changed. A Device reading a Session's Transcript opens
  // it with `?transcript=<Session id>`, and also hears `transcript` each time that Transcript
  // changes; the Transcript is followed while it reads (ticket 143). Each opens with one of
  // each, so a Device that reconnects catches up. A stream with nothing to say says
  // `heartbeat` every HEARTBEAT_MS, which also keeps proxies from closing it, so a Device can
  // tell a stream that went silent from a quiet one (ticket 171, ADR 0040).
  app.get("/api/events", (c) =>
    streamSSE(c, async (stream) => {
      const reading = c.req.query("transcript");
      const due = new Set<"changed" | "transcript">(["changed"]);
      let wake: () => void = () => {};
      const tell = (event: "changed" | "transcript") => {
        due.add(event);
        wake();
      };
      const ends = [changes.subscribe(() => tell("changed"))];
      if (reading) {
        due.add("transcript");
        ends.push(
          changes.subscribeTranscripts((id) => id === reading && tell("transcript")),
        );
        if (transcripts) ends.push(transcripts.follow(reading));
      }
      const end = () => {
        for (const stop of ends.splice(0)) stop();
      };
      stream.onAbort(end);
      while (!stream.aborted) {
        if (due.size === 0) {
          let timer: NodeJS.Timeout | undefined;
          const told = await new Promise<boolean>((resolve) => {
            wake = () => resolve(true);
            timer = setTimeout(() => resolve(false), heartbeatMs);
          });
          clearTimeout(timer);
          wake = () => {};
          if (!told) await stream.writeSSE({ event: "heartbeat", data: "" });
          continue;
        }
        for (const event of [...due]) {
          due.delete(event);
          await stream.writeSSE({ event, data: "" });
        }
      }
      end();
    }),
  );

  // --- Workspaces ---

  // The folder picker's listing of one folder under Home; with no path, where it opens.
  app.get("/api/folders", (c) => {
    const path = c.req.query("path");
    return c.json(
      path === undefined
        ? folders.start(store.newestWorkspaceFolder())
        : folders.list(path),
    );
  });

  app.post("/api/workspaces", async (c) => {
    const body = await c.req.json<{ folder?: string; name?: string }>();
    const folder = expandFolder(body.folder);
    if (!isFolder(folder)) throw new RangeError("That folder doesn't exist on the Host");
    const name = (body.name ?? "").trim() || basename(folder);
    return c.json(store.createWorkspace(name, folder), 201);
  });

  app.patch("/api/workspaces/:id", async (c) => {
    const body = await c.req.json<{ name?: string }>();
    const name = (body.name ?? "").trim();
    if (name === "") throw new RangeError("A name is required");
    store.renameWorkspace(c.req.param("id"), name);
    return c.body(null, 204);
  });

  app.delete("/api/workspaces/:id", async (c) => {
    const id = c.req.param("id");
    store.workspace(id);
    const ideas = store.ideas().filter((idea) => idea.workspaceId === id);
    await sessions.endForIdeas(new Set(ideas.map((idea) => idea.id)));
    await sessions.endForWorkspace(id);
    store.deleteWorkspace(id);
    return c.body(null, 204);
  });

  // A Device asks when it opens a Workspace and about once a minute while it shows it (#88).
  app.post("/api/workspaces/:id/sync", async (c) => {
    const id = c.req.param("id");
    store.workspace(id);
    await issues.sync(id);
    return c.body(null, 204);
  });

  // Not now to a Workspace's skills setup: kept on the Host, so every Device stops offering it;
  // the Workspace settings sheet can still start it (ticket 198).
  app.post("/api/workspaces/:id/skills-setup/not-now", (c) => {
    store.declineSkillsSetup(c.req.param("id"));
    return c.body(null, 204);
  });

  // Taking the offer of Skills setup (ticket 199): its Workspace Session, opened or, while it
  // runs, the one already open, and the triage labels the repo lacks, unless the repo named its
  // own (ADR 0057).
  app.post("/api/workspaces/:id/skills-setup", async (c) => {
    const id = c.req.param("id");
    const sessionId = await sessions.openSkillsSetup(id);
    if (!triageLabelsNamed(store.workspace(id).folder)) void issues.triageLabels(id);
    return c.json({ sessionId } satisfies OpenSessionResponse, 201);
  });

  app.put("/api/workspaces/:id/overrides/:stageId", async (c) => {
    const body = await c.req.json<unknown>();
    assertLaunchOverrides(body);
    store.setOverrides(c.req.param("id"), c.req.param("stageId"), body);
    return c.body(null, 204);
  });

  // --- The Pipeline ---

  app.post("/api/stages", async (c) => {
    const { name } = await c.req.json<{ name?: unknown }>();
    return c.json(store.addStage(stageName(name)), 201);
  });

  app.put("/api/stages/order", async (c) => {
    const { ids } = await c.req.json<{ ids?: unknown }>();
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
      throw new RangeError("The order is a list of Stage ids");
    }
    store.reorderStages(ids);
    return c.body(null, 204);
  });

  app.post("/api/stages/:id/routes", async (c) => {
    const { name, to } = await c.req.json<{ name?: unknown; to?: unknown }>();
    return c.json(
      store.addRoute(c.req.param("id"), routeName(name), routeTarget(to)),
      201,
    );
  });

  app.put("/api/stages/:id/routes/order", async (c) => {
    const { ids } = await c.req.json<{ ids?: unknown }>();
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
      throw new RangeError("The order is a list of Route ids");
    }
    store.reorderRoutes(c.req.param("id"), ids);
    return c.body(null, 204);
  });

  app.patch("/api/routes/:id", async (c) => {
    const { name, to, reason, suggested } = await c.req.json<{
      name?: unknown;
      to?: unknown;
      reason?: unknown;
      suggested?: unknown;
    }>();
    const change: RouteChange = {};
    if (name !== undefined) change.name = routeName(name);
    if (to !== undefined) change.to = routeTarget(to);
    if (reason !== undefined) change.reason = routeReason(reason);
    if (suggested !== undefined) change.suggested = routeSuggested(suggested);
    store.updateRoute(c.req.param("id"), change);
    return c.body(null, 204);
  });

  // A Flow's one line on when to pick it (ticket 253), edited in Settings.
  app.patch("/api/flows/:id", async (c) => {
    const { description } = await c.req.json<{ description?: unknown }>();
    store.updateFlow(c.req.param("id"), { description: flowDescription(description) });
    return c.body(null, 204);
  });

  app.delete("/api/routes/:id", (c) => {
    store.deleteRoute(c.req.param("id"));
    return c.body(null, 204);
  });

  app.delete("/api/stages/:id", (c) => {
    store.deleteStage(c.req.param("id"));
    return c.body(null, 204);
  });

  app.patch("/api/stages/:id", async (c) => {
    const body = await c.req.json<{
      name?: unknown;
      prompt?: unknown;
      returnPrompt?: unknown;
      policy?: unknown;
      launch?: Partial<Record<keyof LaunchOptions, unknown>>;
    }>();
    const stage = store.stage(c.req.param("id"));
    const change: StageChange = {};
    if (body.name !== undefined) change.name = stageName(body.name);
    if (body.prompt !== undefined) {
      if (typeof body.prompt !== "string") throw new RangeError("Bad prompt");
      change.prompt = body.prompt;
    }
    if (body.returnPrompt !== undefined) {
      if (typeof body.returnPrompt !== "string")
        throw new RangeError("Bad Return Prompt");
      change.returnPrompt = body.returnPrompt;
    }
    if (body.policy !== undefined) {
      if (!isSessionPolicy(body.policy)) throw new RangeError("Bad policy");
      change.policy = body.policy;
    }
    if (body.launch !== undefined) {
      const launch: unknown = { ...stage.launch, ...body.launch };
      assertLaunchOptions(launch);
      change.launch = launch;
    }
    store.updateStage(stage.id, change);
    if (change.name !== undefined) void issues.placeAt(stage.id);
    return c.body(null, 204);
  });

  // --- Ideas ---

  app.post("/api/workspaces/:id/ideas", async (c) => {
    const body = await c.req.json<{ title?: string; notes?: string }>();
    const title = (body.title ?? "").trim();
    if (title === "") throw new RangeError("An Idea needs a title");
    const idea = store.createIdea(c.req.param("id"), title, (body.notes ?? "").trim());
    // The Issue opens behind the answer (#86): the Idea shows at once, and its Issue, or why
    // it has none, follows as a change.
    issues.open(idea.id).catch((error) => console.error(error));
    return c.json(idea, 201);
  });

  // A decision added on the board (#91): its Issue opens under the parent's, labelled for the
  // Flow that answers it, and shows its Stage once open.
  app.post("/api/ideas/:id/children", async (c) => {
    const body = await c.req.json<{ title?: string; flowId?: unknown }>();
    const title = (body.title ?? "").trim();
    if (title === "") throw new RangeError("A decision needs a title");
    const flow = store.flows().find((each) => each.id === body.flowId);
    if (!flow || !decisionLabel(flow.name))
      throw new RangeError("A decision runs on Decide, Prototype or Research");
    const parent = store.idea(c.req.param("id"));
    if (!parent.issue)
      throw new Refused(
        `${parent.title} has no Issue yet, so a decision can't go under it`,
      );
    if (parent.doneAt !== null)
      throw new Refused(`${parent.title} is Done, so a decision can't go under it`);
    const child = store.addChild(parent.id, title, flow.id);
    issues
      .open(child.id)
      .then(() => issues.place(child.id))
      .catch((error) => console.error(error));
    return c.json(child, 201);
  });

  app.patch("/api/ideas/:id", async (c) => {
    const body = await c.req.json<{
      title?: string;
      notes?: string;
      issue?: string;
      stageId?: unknown;
    }>();
    if (body.stageId !== undefined) {
      throw new RangeError("An Idea changes Stage only by a Move");
    }
    if (body.title !== undefined && body.title.trim() === "") {
      throw new RangeError("An Idea needs a title");
    }
    const id = c.req.param("id");
    const title = body.title?.trim();
    const idea = store.updateIdea(id, {
      ...(title !== undefined ? { title } : {}),
      ...(body.notes !== undefined ? { notes: body.notes } : {}),
      ...(body.issue !== undefined ? { issue: body.issue.trim() } : {}),
    });
    if (title !== undefined || body.notes !== undefined) {
      void issues.editText(id, { title, body: body.notes });
    }
    return c.json(idea);
  });

  // A Move names where it goes, or the Route of the Idea's Stage it takes (#62). It may name
  // the Flow it goes along, and a Flow alone goes to the Flow's first Stage (#99).
  app.post("/api/ideas/:id/moves", async (c) => {
    const { route, flowId, stopSessions, compactFirst, ...body } = await c.req.json<{
      to?: unknown;
      route?: unknown;
      flowId?: unknown;
      stopSessions?: unknown;
      compactFirst?: unknown;
    }>();
    // Ticket 658: a Move onto a Continue Stage may compact the conversation first.
    if (compactFirst !== undefined && typeof compactFirst !== "boolean") {
      throw new RangeError("Compact first is true or false");
    }
    const arriving = { compactFirst };
    if (flowId !== undefined && typeof flowId !== "string") {
      throw new RangeError("A Flow is named by its id");
    }
    const to =
      body.to === undefined && flowId !== undefined ? store.flowStart(flowId) : body.to;
    if (route !== undefined) {
      if (to !== undefined || flowId !== undefined)
        throw new RangeError("A Move names a Stage or a Route, not both");
      if (typeof route !== "string") throw new RangeError("A Route is named by its id");
      return c.json(
        await moves.take(c.req.param("id"), route, finishingOf(stopSessions), arriving),
      );
    }
    if (stopSessions !== undefined) {
      throw new RangeError("Only a Move to Done can stop Sessions");
    }
    if (to !== null && typeof to !== "string") {
      throw new RangeError("A Move goes to a Stage id, or null for the Idea queue");
    }
    return c.json(await moves.move(c.req.param("id"), to, flowId, arriving));
  });

  // Finishing opens nothing and leaves the Idea's Sessions running, unless asked to stop
  // them (#84). The body is optional.
  app.post("/api/ideas/:id/finish", async (c) => {
    const text = await c.req.text();
    const { stopSessions } = (text ? JSON.parse(text) : {}) as { stopSessions?: unknown };
    return c.json(await moves.finish(c.req.param("id"), finishingOf(stopSessions)));
  });

  app.delete("/api/ideas/:id", async (c) => {
    const id = c.req.param("id");
    store.idea(id);
    await sessions.endForIdeas(new Set([id]));
    void issues.retire(id);
    store.deleteIdea(id);
    return c.body(null, 204);
  });

  app.delete("/api/ideas/:id/not-applied", (c) => {
    store.clearNotApplied(c.req.param("id"));
    return c.body(null, 204);
  });

  app.delete("/api/ideas/:id/not-applied/:field", (c) => {
    const field = c.req.param("field");
    if (!isNotAppliedField(field)) return c.json({ error: "No such field" }, 400);
    store.clearNotApplied(c.req.param("id"), field);
    return c.body(null, 204);
  });

  // --- Sessions ---

  app.post("/api/ideas/:id/sessions", async (c) => {
    const body = await c.req.json<OpenSessionRequest>();
    const sessionId = await sessions.open(c.req.param("id"), body);
    return c.json({ sessionId } satisfies OpenSessionResponse, 201);
  });

  app.get("/api/sessions/:id/transcript", async (c) => {
    const page = await sessions.transcript(c.req.param("id"), {
      before: c.req.query("before"),
      since: c.req.query("since"),
    });
    if (!page) throw new NotFound("No such Session");
    return c.json(page);
  });

  // What the Owner writes in the Compose field (ticket 144): a message is pasted and sent, a
  // draft carried to the TUI view is pasted unsent.
  app.post("/api/sessions/:id/messages", async (c) => {
    await sessions.sendMessage(c.req.param("id"), composedText(await c.req.json()));
    return c.body(null, 204);
  });

  app.post("/api/sessions/:id/draft", async (c) => {
    await sessions.typeDraft(c.req.param("id"), composedText(await c.req.json()));
    return c.body(null, 204);
  });

  app.post("/api/sessions/:id/carry-on", async (c) => {
    const sessionId = await sessions.carryOn(c.req.param("id"));
    return c.json({ sessionId } satisfies OpenSessionResponse, 201);
  });

  /**
   * Where the Idea's unsaved work is (ticket 655): its worktree when it has one, else the
   * Workspace's folder. A worktree that has gone holds nothing unsaved.
   */
  function workOf(idea: Idea): { folder: string; gone: boolean } {
    const { folder } = store.workspace(idea.workspaceId);
    if (!idea.worktree) return { folder, gone: false };
    const at = worktreeFolder(folder, idea.worktree);
    return { folder: at, gone: !existsSync(at) };
  }

  app.get("/api/ideas/:id/recover", async (c) => {
    const idea = store.idea(c.req.param("id"));
    const work = workOf(idea);
    const listed = new Map((await sessions.list()).map((s) => [s.id, s]));
    const current = new Map(store.sessions().map((s) => [s.id, s.conversationId]));
    return c.json({
      conversations: await Promise.all(
        store
          .conversationsOfIdea(idea.id)
          .map((row) =>
            recoveredConversation(
              row,
              listed.get(row.sessionId),
              current.get(row.sessionId),
            ),
          ),
      ),
      changes: work.gone ? { files: [] } : await unsavedWork(work.folder),
    } satisfies RecoverView);
  });

  // A past conversation, read only, before carrying on in it (ticket 267).
  app.get("/api/ideas/:id/recover/conversations/:conversation/transcript", async (c) => {
    const conversationId = c.req.param("conversation");
    const row = store
      .conversationsOfIdea(c.req.param("id"))
      .find((each) => each.conversationId === conversationId);
    if (!row) throw new NotFound("This Idea never had that conversation");
    return c.json(await pastTranscriptPage(row.transcript, c.req.query("before")));
  });

  app.post("/api/ideas/:id/recover/carry-on", async (c) => {
    const { conversationId } = (await c.req.json()) as { conversationId?: unknown };
    if (typeof conversationId !== "string") {
      throw new RangeError("conversationId must be a string");
    }
    const sessionId = await sessions.carryOnIn(c.req.param("id"), conversationId);
    return c.json({ sessionId } satisfies OpenSessionResponse, 201);
  });

  app.post("/api/ideas/:id/recover/save", async (c) => {
    const idea = store.idea(c.req.param("id"));
    const branch = await saveToBranch(
      workOf(idea).folder,
      rescueBranch(idea.issue, new Date()),
    );
    return c.json({ branch } satisfies SavedToBranch);
  });

  app.delete("/api/sessions/:id", async (c) => {
    await sessions.stop(c.req.param("id"));
    return c.body(null, 204);
  });

  if (webDir && existsSync(webDir)) mountStatic(app, webDir);
  return app;
}

/** A folder as typed: `~` is the home folder, and a relative path is under it. */
function expandFolder(input: string | undefined): string {
  const text = (input ?? "").trim();
  if (text === "") throw new RangeError("A folder is required");
  if (text === "~") return homedir();
  if (text.startsWith("~/")) return resolve(homedir(), text.slice(2));
  return isAbsolute(text) ? resolve(text) : resolve(homedir(), text);
}

/** A Stage's name from a request: required, trimmed. */
function stageName(name: unknown): string {
  if (typeof name !== "string" || name.trim() === "") {
    throw new RangeError("A name is required");
  }
  return name.trim();
}

/** Where a Route goes: a Stage id, or null for Done. */
function routeTarget(to: unknown): string | null {
  if (to !== null && typeof to !== "string") {
    throw new RangeError("A Route goes to a Stage id, or null for Done");
  }
  return to;
}

/** A Route's name, trimmed. It may be empty: the Route is then named by where it goes. */
function routeName(name: unknown): string {
  if (typeof name !== "string") throw new RangeError("A Route's name is text");
  return name.trim();
}

/** A Route's reason, why to take it: one line of text, trimmed; "" for none (ADR 0072). */
function routeReason(reason: unknown): string {
  if (typeof reason !== "string" || /[\r\n]/.test(reason))
    throw new RangeError("A Route's reason is one line of text");
  return reason.trim();
}

/** Whether a Route is its Stage's suggested one: true or false (ADR 0072). */
function routeSuggested(suggested: unknown): boolean {
  if (typeof suggested !== "boolean")
    throw new RangeError("Whether a Route is suggested is true or false");
  return suggested;
}

/** A Flow's line on when to pick it: one line of text, trimmed; "" for none. */
function flowDescription(description: unknown): string {
  if (typeof description !== "string" || /[\r\n]/.test(description))
    throw new RangeError("A Flow's line is one line of text");
  return description.trim();
}

/** The text of a Compose field request, checked. */
function composedText(body: unknown): string {
  const { text } = (body ?? {}) as ComposeRequest;
  if (typeof text !== "string") throw new RangeError("A message is text");
  return text;
}

/** The `stopSessions` of a Move to Done, checked. */
function finishingOf(stopSessions: unknown): Finishing {
  if (stopSessions === undefined) return {};
  if (typeof stopSessions !== "boolean")
    throw new RangeError("stopSessions is true or false");
  return { stopSessions };
}
