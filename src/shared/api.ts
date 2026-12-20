/** What the server and a Device say to each other over `/api`. */
import type { LaunchOptions, LaunchOverrides } from "./launch-options.ts";
import type { FlowColor, SessionPolicy } from "./pipeline.ts";

/**
 * How often the changes stream (`/api/events`) says `heartbeat` while it has nothing else to
 * say, so a Device can tell a stream that went silent from a quiet one (ticket 171, ADR 0040).
 */
export const HEARTBEAT_MS = 5000;

/** How a Workspace's last read of its Issues from GitHub went (#88). */
export interface WorkspaceSync {
  /** When k-factory last read the Workspace's Issues from GitHub, or null if it never has. */
  syncedAt: number | null;
  /** Why the last read of GitHub failed; "" when it worked. */
  syncError: string;
  /** The folder has no GitHub repo, so the Workspace's state stays on the Host. */
  localOnly: boolean;
  /**
   * Where the Workspace's Issues are on GitHub, `https://github.com/<owner>/<repo>/issues`, as
   * last read (ticket 256); "" until a read finds an Issue.
   */
  issuesUrl: string;
}

/**
 * Whether a Workspace's folder is set up for Matt Pocock's skills (ticket 198). `done` when it
 * has both marks `/setup-matt-pocock-skills` leaves; `offered` when it hasn't and the skill is
 * on the Host; `declined` after the Owner's Not now; `unavailable` when the skill isn't on the
 * Host or the folder is missing.
 */
export type SkillsSetup = "done" | "offered" | "declined" | "unavailable";

export interface Workspace extends WorkspaceSync {
  id: string;
  name: string;
  folder: string;
  /** Whether `folder` exists on the Host. A Missing Workspace can't start Sessions. */
  missing: boolean;
  /** Whether the folder is set up for Matt Pocock's skills, read each time the state is built. */
  skillsSetup: SkillsSetup;
  /** Launch option overrides by Stage id. A Stage with none takes the global values. */
  overrides: Record<string, LaunchOverrides>;
}

/**
 * One folder on the Host and the folders in it, for picking a Workspace's folder (ticket 7). Only
 * folders under `root`, Home on the Host, are ever listed (ADR 0042).
 */
export interface FolderListing {
  /** The folder listed. */
  path: string;
  /** The folder above it, absent at `root`. */
  parent?: string;
  /** The top the browsing stops at: Home on the Host. */
  root: string;
  /** Whether the folder listed is a git repo, which a Workspace's Issues need (ticket 261). */
  repo: boolean;
  /** Its folders by name, hidden ones (a leading `.`) left out, each marked if a git repo. */
  folders: Array<{ name: string; path: string; repo: boolean }>;
}

export interface Stage {
  id: string;
  name: string;
  prompt: string;
  /** Typed instead of `prompt` on a return to this Stage in the same conversation; "" for none. */
  returnPrompt: string;
  policy: SessionPolicy;
  launch: LaunchOptions;
  /** The Moves this Stage offers first, in order. Moves stay free: any place can be picked. */
  routes: Route[];
}

/** A named Move from its Stage to another Stage, or to Done. */
export interface Route {
  id: string;
  /** "" when the Owner gave none; the target then names it. */
  name: string;
  /** The Stage the route goes to, or null when it finishes the Idea. */
  toStageId: string | null;
  /** Why to take it, in one line: a suggestion's reason or a fork's driver; "" for none. */
  reason: string;
  /** Whether it is the one step its Stage suggests next; at most one per Stage (ADR 0072). */
  suggested: boolean;
}

/** What Settings can change on a Stage. */
export type StageChange = Partial<
  Pick<Stage, "name" | "prompt" | "returnPrompt" | "policy" | "launch">
>;

/** What Settings can change on a Route; `to` is a Stage id, or null for Done. */
export interface RouteChange {
  name?: string;
  to?: string | null;
  reason?: string;
  /** Suggesting one Route unmarks its Stage's other. */
  suggested?: boolean;
}

export interface Idea {
  id: string;
  workspaceId: string;
  title: string;
  notes: string;
  /** The Idea's GitHub Issue (a number or link), once it has one. "" when none. */
  issue: string;
  /** Why no Issue was opened when the Idea entered the Pipeline. "" when there is no reason. */
  issueError: string;
  /** The Stage the Idea is in, or null while it waits in the Idea queue or is Done. */
  stageId: string | null;
  /** When the Owner finished the Idea, or null while it isn't Done. A Done Idea has no Stage. */
  doneAt: number | null;
  /** The Flow the Idea is going through, or null in the Idea queue or on no Flow's Stage. */
  flowId: string | null;
  /** A `stage:` label on the Idea's Issue that names no Stage; "" when there is none. */
  unknownStage: string;
  /** Whether the board has a change its Issue hasn't got yet, such as one made offline (#89). */
  unsynced: boolean;
  /** Board changes that weren't applied because GitHub changed the same field meanwhile. */
  notApplied: NotApplied[];
  /** The sub-issues of its Issue that aren't child Ideas, in GitHub's order, as last read (#90). */
  tickets: Ticket[];
  /** The Idea whose Issue this one's is a sub-issue of (#91); null for an Idea of its own. */
  parentId: string | null;
  /**
   * How many of its child Ideas are done, of all of them: those under its Issue on GitHub,
   * and decisions added on the board still going under it (#91, #159).
   */
  children: ChildCount;
  /** The open issues this Idea's Issue is blocked by; it can't be Moved until they close. */
  waitingOn: IssueSummary[];
  /** Why a decision added on the board isn't under its parent's Issue yet; "" once it is. */
  linkError: string;
  /** The pull request that closes its Issue, as last read (ticket 456); null when there is none. */
  pullRequest: PullRequest | null;
  /**
   * The name of its own worktree, which Claude Code makes at its first Session in a git
   * Workspace (ticket 655); "" while it has none.
   */
  worktree: string;
  /** That worktree's branch, while the Idea isn't Done; "" otherwise. */
  branch: string;
  updatedAt: number;
}

/** A pull request that closes an Idea's Issue, as the Idea sheet's On GitHub rows show it. */
export interface PullRequest {
  number: number;
  /** The pull request on GitHub. */
  url: string;
  state: "open" | "merged" | "closed";
  /** Its head branch. */
  branch: string;
  /** The branch on GitHub. */
  branchUrl: string;
  /** How the check runs on its head commit stand (ticket 657); null when it has none. */
  checks: PullChecks | null;
}

/**
 * The check runs on a pull request's head commit, rolled up (ticket 657): failing as soon as one
 * has failed, with how many; else running while one hasn't finished; else passing.
 */
export interface PullChecks {
  state: "passing" | "failing" | "running";
  /** How many have failed; 0 unless failing. */
  failing: number;
}

/** One of an Idea's Tickets: a sub-issue of its Issue that isn't a child Idea (#90). */
export interface Ticket extends IssueSummary {
  /** Closed on GitHub. */
  done: boolean;
  /** The issue on GitHub. */
  url: string;
  /** The open issues it is blocked by; none once they close, or once it is done. */
  waitingOn: IssueSummary[];
}

/** How many of an Idea's children are done, of how many. */
export interface ChildCount {
  done: number;
  total: number;
}

/** An issue on GitHub, by its number and title. */
export interface IssueSummary {
  number: number;
  title: string;
}

/**
 * A board change to an Idea that a sync didn't apply, because GitHub changed the same field
 * first (#89, ADR 0014): its title, its notes (the Issue's body), or its place (Stage, Idea
 * queue or Done). `board` is what the board had: the text, or the place's name.
 */
export interface NotApplied {
  field: NotAppliedField;
  board: string;
}

/** The fields a board change can go unapplied in. */
export type NotAppliedField = "title" | "notes" | "place";

export const isNotAppliedField = (value: string): value is NotAppliedField =>
  value === "title" || value === "notes" || value === "place";

/** One of Matt Pocock's flows (#98): a coloured line through the shared Stages, in order. */
export interface Flow {
  id: string;
  name: string;
  color: FlowColor;
  /** One line on when to pick it, shown where an Idea starts (ticket 253); "" when none. */
  description: string;
  stageIds: string[];
}

/**
 * A Claude Session opened for an Idea at a Stage, or, as a Workspace Session, for a Workspace
 * (ADR 0031). Running or Stopped comes from tmux.
 */
export interface Session {
  id: string;
  /** The Idea it was opened for; null for a Workspace Session. */
  ideaId: string | null;
  /** The Stage it was opened at; null for a Workspace Session. */
  stageId: string | null;
  /** The Workspace a Workspace Session belongs to, such as Skills setup's; null for an Idea's. */
  workspaceId: string | null;
  launch: LaunchOptions;
  createdAt: number;
  state: SessionState;
  /** Still open, running or exited, for an Idea that is Done (#84). */
  finished: boolean;
  /** What the Session needs from the Owner, if anything (#5). */
  attention: SessionAttention | null;
  /**
   * Whose turn it is while it runs (#354, ADR 0059): Claude Code's, at work on one, or the
   * Owner's; null once it no longer runs.
   */
  turn: SessionTurn | null;
  /** Why it is no longer running; null while it runs (#149). */
  ending: SessionEnding | null;
  /**
   * Its resume found no conversation, as when Claude Code's transcript is gone, so a new one
   * started in its place (#150).
   */
  conversationNotFound: boolean;
  /**
   * How full its context is, as its Claude Code's status line last said (ticket 166); null
   * before the first reading, and whenever Claude Code sends no numbers, never 0.
   */
  context: ContextReading | null;
  /**
   * When k-factory last carried it on after the plan's limit reset (ticket 656), in ms since the
   * epoch; null if it never has.
   */
  carriedOnAfterLimitAt: number | null;
  /** When k-factory started this Session to carry on one that stopped by itself (ADR 0068). */
  carriedOnByItselfAt: number | null;
  /** Whether it stopped again after three tries to carry it on, so k-factory stopped trying. */
  gaveUpCarryingOn: boolean;
  /**
   * A Prompt k-factory typed into Claude Code's input still waits there unsent (ticket
   * 668): a message sent now goes under it.
   */
  promptTyped: boolean;
  /** The Ticket it was opened to build on its own (ticket 659); null for any other. */
  ticket: number | null;
}

/** The Host's own settings (ticket 656), in Settings' k-factory tab. */
export interface HostSettings {
  /** Whether a Session the plan's limit stopped is carried on once the limit resets. */
  carryOnAfterLimit: boolean;
  /** Whether a Session that stops by itself carries on by itself (ADR 0068). */
  carryOnAfterStop: boolean;
}

/** A Session's context fill, from Claude Code's status line (ticket 166). */
export interface ContextReading {
  /** Claude Code's `used_percentage`: the share of the auto-compact window in use, 0 to 100. */
  usedPercentage: number;
  /** Tokens in context: input and cache tokens of the last response. */
  tokens: number;
  /** The model's whole context window, in tokens. */
  windowSize: number;
  /** When Claude Code reported it, to the second, in ms since the epoch. */
  readAt: number;
}

/** One of the plan's usage windows (ticket 166). */
export interface UsageWindow {
  /** How much of the window is used, 0 to 100. */
  usedPercentage: number;
  /** When the window resets, in ms since the epoch. */
  resetsAt: number;
}

/** The plan's two usage windows (ticket 166); either is null when there is none to show. */
export interface PlanWindows {
  fiveHour: UsageWindow | null;
  sevenDay: UsageWindow | null;
}

/**
 * The plan's usage, account-wide (ticket 166): the newest reading from any Session's status
 * line, kept so it outlives that Session. A window is null when the newest reading had none, or
 * once it has reset since.
 */
export interface PlanUsage extends PlanWindows {
  /** When the newest reading was taken, in ms since the epoch; null before any. */
  readAt: number | null;
  /**
   * Set once a Session stopped on the rate limit, until the window it hit resets: `until` in ms
   * since the epoch, or null when no reading said when. Null while the plan isn't limited.
   */
  limited: { until: number | null } | null;
}

/** How Claude Code ended: its exit code, or the signal that stopped it; null when unknown. */
export interface ExitStatus {
  code: number | null;
  signal: number | null;
}

/**
 * Why a Session is no longer running (#149, ADR 0026). Exited: Claude Code ended, with its exit
 * code, or the signal that stopped it. Closed: the Owner closed it, or k-factory did, as when
 * Carry on replaced it. Stopped: tmux or the Host went away.
 */
export type SessionEnding =
  ({ kind: "exited" } & ExitStatus) | { kind: "closed" } | { kind: "stopped" };

/**
 * Waiting: Claude Code stopped partway through a turn for the Owner (a permission prompt, a
 * question, a plan to approve). Bell: the program rang the terminal bell while no Device
 * viewed the Session. Waiting outranks a Bell (#5, ADR 0020).
 */
export type SessionAttention = "waiting" | "bell";

/** Whose turn a running Session is on (#354): Claude Code is Working, or it is Your turn. */
export type SessionTurn = "working" | "yours";

/**
 * Running while Claude Code runs. Exited once it has ended: its pane stays, so its last words
 * can be read, until the Owner closes it. Stopped once tmux no longer holds it.
 */
export type SessionState = "running" | "exited" | "stopped";

/**
 * An Idea taken onto, along or off the Pipeline. A null Stage is the Idea queue, or Done when
 * `fromDone` or `toDone` says so.
 */
export interface Move {
  id: string;
  ideaId: string;
  fromStageId: string | null;
  toStageId: string | null;
  /** The Idea was Done before this Move. */
  fromDone: boolean;
  /** This Move finished the Idea. */
  toDone: boolean;
  /** The name of the route the Move took, as it was then; "" when it took none or an unnamed one. */
  routeName: string;
  /** This Move finished the Idea because its Issue was closed as not planned on GitHub. */
  notPlanned: boolean;
  createdAt: number;
}

/**
 * A Session opened for an Idea at a Stage, by a Move or by hand. `carriedOn` when the open
 * carried on the Idea's running Session, typing the Stage's Prompt into it, rather than
 * starting a Session.
 */
export interface SessionOpen {
  id: string;
  ideaId: string;
  sessionId: string;
  stageId: string;
  carriedOn: boolean;
  createdAt: number;
}

/** The answer to a Move: the Idea where it now is, and the Session the Move opened, if any. */
export interface MoveResponse {
  idea: Idea;
  sessionId: string | null;
}

export interface AppState {
  workspaces: Workspace[];
  stages: Stage[];
  /** Matt Pocock's flows over the Stages, in the order a Move picks among them. */
  flows: Flow[];
  ideas: Idea[];
  sessions: Session[];
  /** Every Move, oldest first: with the Session opens, the Ideas' History. */
  moves: Move[];
  /** Every Session open, oldest first. */
  sessionOpens: SessionOpen[];
  /** The plan's usage, account-wide (ticket 166). */
  plan: PlanUsage;
  /** The Host's own settings (ticket 656). */
  settings: HostSettings;
}

/**
 * The body of `POST /api/ideas/:id/sessions`: only the Session policy. The server takes the
 * Prompt from the Stage and the Launch options from the Stage and the Workspace's Overrides.
 */
export interface OpenSessionRequest {
  /** `fresh` starts a new Claude conversation; `continue` carries on the Idea's last one. */
  policy: SessionPolicy;
  /**
   * A Ticket of the Idea to build on its own (ticket 659): the Session opens fresh at the Idea's
   * Build Stage with `/implement #<ticket>` typed in.
   */
  ticket?: number;
}

export interface OpenSessionResponse {
  sessionId: string;
}

/**
 * The body of `POST /api/sessions/:id/messages`, which pastes the Compose field's text into the
 * Session's Claude Code and presses Enter, and of `POST /api/sessions/:id/draft`, which pastes
 * it unsent (ticket 144).
 */
export interface ComposeRequest {
  text: string;
}

export const TERMINAL_PATH = "/api/terminal/";

/** The WebSocket close code that says the Session has ended, so the page stops reconnecting. */
export const TERMINAL_SESSION_ENDED = 4000;

/** A terminal's size in character cells. */
export interface TerminalSize {
  cols: number;
  rows: number;
}

/** What a Device sends on a terminal socket. The server sends raw output as text. */
export type TerminalClientMessage =
  /**
   * `automatic` marks what the terminal sent by itself, answering tmux's queries (#5). The
   * Owner's own keys carry `seq`, numbered from 1 for the life of the terminal on its page: the
   * server acknowledges them, and drops one it already took (ticket 392, ADR 0058).
   */
  | { type: "input"; data: string; automatic?: boolean; seq?: number }
  | { type: "resize"; cols: number; rows: number }
  /**
   * The Session takes this terminal's size, and follows its resizes, until another terminal
   * claims it. Sent by a page the Owner can see; the Owner typing claims too (#52, ADR 0023).
   */
  | { type: "claim" }
  /** The page was hidden: if this terminal sizes its Session, it stops, and the size stays. */
  | { type: "release" }
  /** Is this socket alive? The server answers `pong` at once (ticket 392, ADR 0058). */
  | { type: "ping" };

/**
 * What the server says on a terminal socket besides the Session's output, as a binary frame
 * with JSON inside, so it can't be taken for output (ticket 392, ADR 0058): `ack` names the
 * highest of the Owner's keys written to the Session; `pong` answers a `ping`.
 */
export type TerminalServerMessage = { type: "ack"; seq: number } | { type: "pong" };

/** The commit a Host runs (#8): read from its checkout when the server starts. */
export interface RunningCommit {
  /** The short hash, seven characters. */
  commit: string;
  /** When it was committed, in ms. */
  committedAt: number;
  subject: string;
}

/**
 * How the hourly update's last run ended (#8, ADR 0019): it moved to the newest main, found
 * it already there, or failed. Commits are short hashes; `at` is when the run ended, in ms.
 */
export type UpdateRecord =
  | { at: number; outcome: "up-to-date"; from: string }
  | { at: number; outcome: "updated"; from: string; to: string }
  | {
      at: number;
      outcome: "failed";
      reason: string;
      /** The commit the Host had when the run started; absent when git couldn't say. */
      from?: string;
      /** The newest main it tried to move to; absent when it couldn't tell. */
      to?: string;
      /** The commit the Host still runs after the failure; absent when that isn't known. */
      running?: string;
    };

/**
 * The steps of an update run, in order (ticket 390): getting main, building and testing,
 * restarting the server, and going back when the new version doesn't answer (ADR 0052).
 */
export type UpdateStep = "fetch" | "build" | "restart" | "back";

/** An update run under way: the step it said last, and when it said it, in ms. */
export interface UpdateProgress {
  step: UpdateStep;
  since: number;
}

/** `GET /api/version`. */
export interface VersionInfo {
  /** Null when the server doesn't run from a git checkout. */
  running: RunningCommit | null;
  /** Null before any update has run on this Host. */
  lastUpdate: UpdateRecord | null;
  /** The run under way, hourly or pressed; null when none is (ticket 390). */
  updating: UpdateProgress | null;
  /** Whether this Host has an update to start: only the Installed instance does (ticket 390). */
  canUpdate: boolean;
}

/** One conversation an Idea had, as Recover lists it (#152). */
export interface RecoveredConversation {
  conversationId: string;
  /** The Session it ran in. */
  sessionId: string;
  /** The name of the Stage it ran at, or "" when that Stage has been removed. */
  stage: string;
  model: string;
  /** When it last started or was resumed in a Session. */
  seenAt: number;
  /** Whether Claude Code's transcript of it is still on disk; unknown when none was reported. */
  transcript: "on-disk" | "missing" | "unknown";
  /**
   * The start of its last reply, as plain words cut to about two lines, so conversations at one
   * Stage tell apart (ticket 267); null when its Transcript isn't on disk or holds no reply.
   */
  lastReply: string | null;
  /** How it came to an end (ticket 267); null while its Session still runs in it. */
  ended: ConversationEnding | null;
}

/**
 * How a conversation an Idea had came to an end (ticket 267): its Session's ending, or cleared,
 * when its Session went on in another conversation (a `/clear`, or a `/resume` of another).
 */
export type ConversationEnding = SessionEnding | { kind: "cleared" };

/** A file in the Workspace folder that git hasn't got as it is now. */
export interface ChangedFile {
  path: string;
  status: "modified" | "new" | "deleted";
}

/** The Workspace folder's uncommitted changes, or why they couldn't be read. */
export type UnsavedWork = { files: ChangedFile[] } | { error: string };

/** What Recover shows for an Idea (#152). */
export interface RecoverView {
  /** Newest first. */
  conversations: RecoveredConversation[];
  changes: UnsavedWork;
}

/** Where Recover saved the unsaved work (#152). */
export interface SavedToBranch {
  branch: string;
}
