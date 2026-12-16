#!/usr/bin/env node
// Stands in for `claude` in the tests. It records its arguments, working folder and whether the
// advisor tool is disabled. Like Claude Code it reads keys raw with bracketed paste on: Enter
// (CR) sends the line, a line feed (Ctrl+J) is a new line in the input, Backspace (DEL)
// deletes the last character, Ctrl+U clears the input. It runs the `SessionStart` hooks given in `--settings` once it is ready, unless
// `$KF_TEST_LOG/hold-ready` exists, in which case it waits until that file is gone.
// Like Claude Code, it saves a conversation only once a line is sent: `--resume` fails with
// exit 1 when nothing was saved, and `--session-id` fails with exit 1 on an id that was.
// `/print N` prints N numbered lines, `line-001-end` on, for scrollback to scroll through.
// Like Claude Code it runs the hooks in `--settings` for each event: `UserPromptSubmit` as a
// line is sent and `Stop` once it is answered. These lines stop partway through the turn, as
// Claude Code does when it needs the Owner (#5): `/ask` (a permission prompt), `/question`
// (AskUserQuestion), `/plan` (ExitPlanMode), `/agent-asks` (a subagent's permission prompt,
// then that subagent's tool finishing), `/ask-then-compact` (a prompt, then compaction).
// `/compact <what to keep>` compacts, held while `hold-compact` is in the log folder.
// `/grill-questions` ends its turn with questions in plain text, as a Grill does: no dialog.
// `/work` starts a turn and keeps at it (#354): Escape or Ctrl+C alone interrupts it, as Claude
// Code's do, firing no hook, and a line sent meanwhile ends it with its reply and `Stop` first.
// `/bell` rings the terminal bell. `/fail` ends the program with exit code 1. `/bash CMD` runs
// CMD as Claude Code's Bash tool does, after what `SessionStart` hooks wrote to `CLAUDE_ENV_FILE`.
// `/red` prints `red-mark` in the palette's red (ANSI 1).
// Like Claude Code it keeps a transcript, `$KF_TEST_LOG/transcripts/<conversation>.jsonl`, in
// Claude Code's shape, and `SessionStart`'s `transcript_path` names it (#141). Each line sent
// adds the Owner's message and, once answered, a made-up reply ("Made-up reply to: <line>").
// A `no-transcript-path` file in `$KF_TEST_LOG` leaves `transcript_path` out, and a
// `misnamed-transcript-path` file names a file not named for the conversation.
// `/transcript SECTION` adds a made-up section instead of a turn (see SECTIONS), and `/clear`
// starts a new conversation, as Claude Code's does. All of it is made up: no real names,
// hosts, paths or logins.
// `--worktree NAME` makes and enters a worktree as Claude Code does (see enterWorktree).
// It takes only the flags in k-factory's list of the Claude Code inputs it relies on
// (src/server/claude-code.ts), ending as Claude Code does with `error: unknown option` on any
// other, and fires only the hook events that list names (ticket 411).
// Like Claude Code it runs the `statusLine` command in `--settings` (ticket 166) with its JSON
// on stdin, pretty-printed as the docs show it: once the conversation starts, and after each
// reply. Each reply adds 16,000 tokens of context, 10% of a made-up 160,000-token
// auto-compact window in a 200,000-token one; before the first reply the percentages are
// null. A `rate-limits.json` file in `$KF_TEST_LOG` is sent as `rate_limits` once a reply has
// come. The last input is kept in `<pid>.statusline-input`, and what the command printed is
// appended to `<pid>.statusline-output`. `/rate-limit` ends the turn on the rate limit: it
// runs the `StopFailure` hooks with `error: "rate_limit"` instead of answering. A
// `status-line-second` file in `$KF_TEST_LOG` holds the clock still for the status line: its
// `date` prints the epoch second in it, so readings can land in the same second.
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { CLAUDE_CODE_INPUTS } from "../../src/server/claude-code.ts";

const dir = process.env.KF_TEST_LOG;
const log = join(dir, String(process.pid));
const args = process.argv.slice(2);

/**
 * `--worktree <name>`, as Claude Code does it (ticket 655): in a git repository, the worktree
 * `.claude/worktrees/<name>` at its root, made on a new branch `worktree-<name>` from
 * `origin/HEAD`, else `HEAD`, when it isn't there yet; the program then runs in it. Outside a
 * repository it ends with Claude Code's own words.
 */
function enterWorktree(name) {
  // Like the server's gitEnv(): a GIT_DIR from a git hook that runs the tests never points this
  // git at another repo.
  const env = { ...process.env };
  for (const each of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"]) {
    delete env[each];
  }
  const git = (...gitArgs) =>
    execFileSync("git", gitArgs, {
      encoding: "utf8",
      env,
      stdio: ["ignore", "pipe", "ignore"],
    });
  let top;
  try {
    top = git("rev-parse", "--show-toplevel").trim();
  } catch {
    process.stderr.write("Can only use --worktree in a git repository\n");
    process.exit(1);
  }
  const at = join(top, ".claude", "worktrees", name);
  if (!existsSync(at)) {
    let base = "HEAD";
    try {
      base = git("rev-parse", "--verify", "-q", "origin/HEAD").trim();
    } catch {}
    git("worktree", "add", "-q", "-B", `worktree-${name}`, at, base);
  }
  process.chdir(at);
}
const worktreeAt = args.indexOf("--worktree");
if (worktreeAt >= 0) enterWorktree(args[worktreeAt + 1]);
// Tests read this launch log while launches start (launch-log.ts) and count a launch by its
// `.args` file, so a launch appears whole: its other files first, then `.args`, written beside
// it and renamed into place. A reader that sees the launch sees all of it (ticket 383).
writeFileSync(`${log}.cwd`, `${process.cwd()}\n`);
writeFileSync(`${log}.advisor`, process.env.CLAUDE_CODE_DISABLE_ADVISOR_TOOL ?? "");
writeFileSync(`${log}.noflicker`, process.env.CLAUDE_CODE_NO_FLICKER ?? "");
writeFileSync(`${log}.args.tmp`, args.map((arg) => `${arg}\0`).join(""));
renameSync(`${log}.args.tmp`, `${log}.args`);

let conversation = "";
let resume = false;
let settings = "{}";
/** Tokens in context, as of the last reply. */
let contextTokens = 0;
let replies = 0;
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--resume") {
    resume = true;
    conversation = args[++i];
  } else if (arg === "--session-id") conversation = args[++i];
  else if (arg === "--settings") settings = args[++i];
  else if (["--model", "--effort", "--advisor", "--worktree"].includes(arg)) i++;
  // Only the flags k-factory's list names (ticket 411): any other is turned away with Claude
  // Code's own words, so no test can pass on a flag the real program would refuse.
  if (arg.startsWith("--") && !CLAUDE_CODE_INPUTS.flags.includes(arg)) {
    process.stderr.write(`error: unknown option '${arg}'\n`);
    process.exit(1);
  }
}
const saved = join(dir, `conversation-${conversation}`);
if (resume && !existsSync(saved)) {
  process.stderr.write(`No conversation found with session ID: ${conversation}\n`);
  process.exit(1);
}
if (!resume && existsSync(saved)) {
  process.stderr.write(`Session ID ${conversation} is already in use.\n`);
  process.exit(1);
}

let input = "";
process.stdin.setRawMode(true);
process.stdin.setEncoding("utf8");
process.stdout.write("\x1b[?2004h");
process.stdout.write("fake claude ready\r\n> ");
process.stdin.on("data", (chunk) => {
  // An interrupt ends a turn at work, as Claude Code's Escape or Ctrl+C does: no hook fires.
  if (working && (chunk === "\x1b" || chunk === "\x03")) {
    working = false;
    process.stdout.write("\r\nInterrupted\r\n> ");
    return;
  }
  // Each bracketed paste is recorded whole, so tests can tell a paste from typing.
  for (const part of chunk.split("\x1b[200~").slice(1)) {
    const pasted = part.split("\x1b[201~")[0];
    appendFileSync(`${log}.pastes`, `${JSON.stringify(pasted)}\n`);
  }
  for (const key of chunk.replaceAll("\x1b[200~", "").replaceAll("\x1b[201~", "")) {
    if (key === "\r") send();
    else if (key === "\x7f") {
      input = Array.from(input).slice(0, -1).join("");
      process.stdout.write("\b \b");
    } else if (key === "\x15") {
      input = "";
      process.stdout.write("\r\n> ");
    } else {
      input += key;
      process.stdout.write(key === "\n" ? "\r\n" : key);
    }
  }
});

/** Whether a `/work` turn is still at work. */
let working = false;

/** Ends a `/work` turn with its reply, as Claude Code answers before it reads what came next. */
function finishWork() {
  working = false;
  record(assistantEntry("Made-up reply to: /work"));
  runHooks("Stop", {});
  process.stdout.write("\r\nworked\r\n");
}

function send() {
  if (working) finishWork();
  const line = input;
  input = "";
  writeFileSync(saved, "");
  appendFileSync(`${log}.input`, `${line}\n`);
  const section = line.match(/^\/transcript (\w+)$/)?.[1];
  if (section) {
    // A line sent is a submitted prompt, as Claude Code's own are, so its hook fires (ticket 668).
    runHooks("UserPromptSubmit", { prompt: line });
    record(...SECTIONS[section]());
    process.stdout.write(`\r\nwrote transcript ${section}\r\n`);
    // A Grill's opening ends on its question to the Owner, asked as Claude Code asks one.
    if (section === "grill") {
      runHooks("PreToolUse", { tool_name: "AskUserQuestion" });
      process.stdout.write("Where should Share sheet live?\r\n");
      return;
    }
    process.stdout.write("> ");
    return;
  }
  // Cuts the transcript to its first half, as nothing Claude Code does would, so a cursor
  // past the new end has nothing to point at (#141).
  if (line === "/shrink-transcript") {
    const text = readFileSync(transcriptPath(), "utf8");
    writeFileSync(transcriptPath(), text.slice(0, Math.floor(text.length / 2)));
    process.stdout.write(`\r\nshrank transcript\r\n> `);
    return;
  }
  // `/compact <what to keep>`, as Claude Code compacts: `SessionStart` fires with its source
  // `compact` once it has finished, held while `hold-compact` is in the log folder (ticket 658).
  if (line === "/compact" || line.startsWith("/compact ")) {
    const compacted = () => {
      if (existsSync(join(dir, "hold-compact"))) return setTimeout(compacted, 50);
      runHooks("SessionStart", startPayload("compact"));
      process.stdout.write("\r\ncompacted\r\n> ");
    };
    compacted();
    return;
  }
  if (line === "/clear") {
    conversation = randomUUID();
    runHooks("SessionStart", startPayload("clear"));
    process.stdout.write(`\r\ncleared\r\n> `);
    return;
  }
  record(userEntry(line));
  runHooks("UserPromptSubmit", { prompt: line });
  process.stdout.write(`\r\ngot: ${line.replaceAll("\n", "\r\n")}\r\n`);
  const print = line.match(/^\/print (\d+)$/);
  if (print) {
    // Fills the pane with numbered lines, so tests have scrollback to scroll through.
    for (let n = 1; n <= Number(print[1]); n++) {
      process.stdout.write(`line-${String(n).padStart(3, "0")}-end\r\n`);
    }
  }
  if (line === "/bell") process.stdout.write("\x07");
  // A command Claude runs with its Bash tool, as the Owner might ask it to (ticket 527).
  const command = line.match(/^\/bash (.+)$/s)?.[1];
  if (command) runBash(command);
  // Text in the terminal palette's red, for checking the palette the terminal draws in (#125).
  if (line === "/red") process.stdout.write("\x1b[31mred-mark\x1b[0m\r\n");
  // A hyperlink (OSC 8), as Claude Code prints a pull request's, and an address in plain text
  // (ticket 680).
  if (line === "/links")
    process.stdout.write(
      "\x1b]8;;https://example.com/pr/7\x1b\\the pull request\x1b]8;;\x1b\\\r\n" +
        "docs at https://example.com/docs/start.\r\n",
    );
  // The pane's size as the line is read, asked of the terminal itself rather than waiting
  // for the resize signal (#52). Node's getWindowSize() is the size the last SIGWINCH
  // reported, and keys can arrive before it (ticket 318); `stty size` asks the terminal.
  if (line === "/size") {
    const [rows, cols] = execFileSync("stty", ["size"], {
      stdio: ["inherit", "pipe", "ignore"],
      encoding: "utf8",
    })
      .trim()
      .split(" ");
    process.stdout.write(`size: ${cols}x${rows}\r\n`);
  }
  if (line === "/emoji") {
    // A joined emoji and a plain one, each followed by a marker, then a second marker two
    // columns in: tmux gives each emoji 2 columns, so each pair of markers lines up (#50).
    process.stdout.write(
      "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}family-mark\r\n  family-next\r\n",
    );
    process.stdout.write("\u{1F642}smile-mark\r\n  smile-next\r\n");
  }
  const stopsForTheOwner = {
    "/ask": () => runHooks("PermissionRequest", { tool_name: "Bash" }),
    "/question": () => runHooks("PreToolUse", { tool_name: "AskUserQuestion" }),
    "/plan": () => runHooks("PreToolUse", { tool_name: "ExitPlanMode" }),
    "/agent-asks": () => {
      runHooks("PermissionRequest", { tool_name: "Bash", agent_id: "agent-1" });
      runHooks("PostToolUse", { tool_name: "Read", agent_id: "agent-2" });
    },
    "/ask-then-compact": () => {
      runHooks("PermissionRequest", { tool_name: "Bash" });
      runHooks("SessionStart", startPayload("compact"));
    },
  }[line];
  if (stopsForTheOwner) {
    stopsForTheOwner();
    process.stdout.write("Do you want to proceed?\r\n");
    return;
  }
  if (line === "/work") {
    working = true;
    process.stdout.write("working on it\r\n");
    return;
  }
  if (line === "/rate-limit") {
    runHooks("StopFailure", { error: "rate_limit" });
    process.stdout.write("API Error: made-up rate limit reached\r\n> ");
    return;
  }
  if (line === "/exit") {
    // Like Claude Code's /exit: the program ends, and its pane is left behind.
    process.stdout.write("fake claude exited\r\n");
    process.exit(0);
  }
  if (line === "/fail") {
    // Claude Code ending with an error after running for a while.
    process.stdout.write("fake claude failed\r\n");
    process.exit(1);
  }
  record(
    assistantEntry(
      line === "/grill-questions"
        ? "Two made-up questions:\n\n1. Which made-up colour first?\n2. When should it ship?"
        : `Made-up reply to: ${line}`,
    ),
  );
  runHooks("Stop", {});
  replies++;
  contextTokens += 16_000;
  runStatusLine();
  process.stdout.write("> ");
}

/**
 * Runs the `statusLine` command given in `--settings`, as Claude Code does, with its JSON on
 * stdin, in this folder. Keeps the input, and appends what the command printed.
 */
function runStatusLine() {
  const command = JSON.parse(settings).statusLine?.command;
  if (!command) return;
  const window = 200_000;
  const compactWindow = 160_000;
  const used = replies === 0 ? null : Math.round((contextTokens * 100) / compactWindow);
  const rateLimits = join(dir, "rate-limits.json");
  const status = {
    session_id: conversation,
    transcript_path: transcriptPath(),
    cwd: process.cwd(),
    model: { id: "made-up-model", display_name: "Made-up" },
    workspace: { current_dir: process.cwd(), project_dir: process.cwd() },
    version: "0.0.0-made-up",
    context_window: {
      total_input_tokens: contextTokens,
      total_output_tokens: replies * 100,
      context_window_size: window,
      used_percentage: used,
      remaining_percentage: used === null ? null : 100 - used,
      current_usage:
        replies === 0
          ? null
          : {
              input_tokens: 1000,
              output_tokens: 100,
              cache_creation_input_tokens: 5000,
              cache_read_input_tokens: contextTokens - 6000,
            },
    },
    ...(replies > 0 && existsSync(rateLimits)
      ? { rate_limits: JSON.parse(readFileSync(rateLimits, "utf8")) }
      : {}),
  };
  const input = JSON.stringify(status, null, 2);
  writeFileSync(`${log}.statusline-input`, input);
  let printed;
  try {
    printed = execFileSync("/bin/sh", ["-c", command], { input, env: statusLineEnv() });
  } catch (error) {
    // A status line that fails shows what it printed, and Claude Code carries on.
    printed = error.stdout ?? "";
  }
  appendFileSync(`${log}.statusline-output`, printed);
}

/** The transcript file of the conversation running now. */
function transcriptPath() {
  const name = existsSync(join(dir, "misnamed-transcript-path"))
    ? "not-this-conversation"
    : conversation;
  return join(dir, "transcripts", `${name}.jsonl`);
}

/** `SessionStart`'s input, from `source`, naming the transcript unless told not to. */
function startPayload(source) {
  return existsSync(join(dir, "no-transcript-path"))
    ? { source }
    : { source, transcript_path: transcriptPath() };
}

/** Appends `entries` to the conversation's transcript, one JSON line each. */
function record(...entries) {
  mkdirSync(join(dir, "transcripts"), { recursive: true });
  const lines = entries.map((entry) =>
    typeof entry === "string" ? entry : JSON.stringify(entry),
  );
  appendFileSync(transcriptPath(), lines.map((line) => `${line}\n`).join(""));
}

/** The Owner's message `text`, as Claude Code records it. */
function userEntry(text) {
  return {
    type: "user",
    uuid: randomUUID(),
    parentUuid: null,
    isSidechain: false,
    sessionId: conversation,
    origin: { kind: "human" },
    message: { role: "user", content: text },
  };
}

/** Claude's message of `content` blocks (or one text block), as Claude Code records it. */
function assistantEntry(content, extra = {}) {
  return {
    type: "assistant",
    uuid: randomUUID(),
    parentUuid: null,
    isSidechain: false,
    sessionId: conversation,
    ...extra,
    message: {
      role: "assistant",
      type: "message",
      content: typeof content === "string" ? [{ type: "text", text: content }] : content,
    },
  };
}

function toolUse(id, name, input) {
  return assistantEntry([{ type: "tool_use", id, name, input }]);
}

function toolResult(id, content, isError) {
  return {
    type: "user",
    uuid: randomUUID(),
    parentUuid: null,
    isSidechain: false,
    message: {
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: id,
          content,
          ...(isError ? { is_error: true } : {}),
        },
      ],
    },
  };
}

/** The made-up transcript sections `/transcript SECTION` adds. */
const SECTIONS = {
  // Two short turns, with bookkeeping between them, one line of it longer than the reader
  // reads at a time, and an entry type the reader doesn't know.
  basic: () => [
    userEntry("Please tidy the made-up notes."),
    assistantEntry("Tidied the made-up notes."),
    {
      type: "file-history-snapshot",
      messageId: "m-1",
      snapshot: { padding: "x".repeat(70_000) },
    },
    { type: "ai-title", aiTitle: "Made-up title" },
    userEntry("And the second list?"),
    assistantEntry("The second list is tidy too."),
    { type: "kf-unknown-entry", uuid: "x-1", something: 42 },
  ],
  // One turn of thinking and tool calls: a Bash call, a failing Read, an Agent with a line of
  // the subagent's own conversation, a result far longer than a Transcript keeps, and a line
  // that isn't JSON.
  tools: () => [
    userEntry("Please check the made-up project."),
    assistantEntry([
      { type: "thinking", thinking: "Made-up thinking.", signature: "c2ln" },
    ]),
    toolUse("toolu_bash", "Bash", { command: "git status\ngit log -1" }),
    toolResult("toolu_bash", "On branch made-up\nnothing to commit"),
    toolUse("toolu_read", "Read", { file_path: "/project/missing.txt" }),
    toolResult("toolu_read", "File does not exist.", true),
    toolUse("toolu_agent", "Agent", { description: "Look around the made-up project" }),
    assistantEntry("The subagent's own made-up words.", { isSidechain: true }),
    toolResult("toolu_agent", [{ type: "text", text: "Made-up agent summary." }]),
    toolUse("toolu_long", "Bash", { command: "cat made-up.log" }),
    toolResult(
      "toolu_long",
      Array.from({ length: 3000 }, (_, n) => `made-up log line ${n + 1}`).join("\n"),
    ),
    '{"type":"user","message":{"role":"user","content":"this made-up line is cut off',
    assistantEntry("Checked the made-up project."),
  ],
  // One turn whose reply is Markdown: a heading, a list, a code block, a web address, a file
  // path, and text that would be HTML.
  markdown: () => [
    userEntry("Show me the made-up plan."),
    assistantEntry(
      "## Made-up plan\n\n- Tidy the made-up notes\n- Read notes/plan.md again\n\n```ts\nconst answer = 42;\n```\n\nThe made-up guide is at https://links.example.test/guide and <b>not html</b> stays text.",
    ),
  ],
  // One turn whose reply names a dev server on the Host's loopback (ticket 654), on the port a
  // `devserver-port` file in `$KF_TEST_LOG` names, else 5173.
  devserver: () => [
    userEntry("Start the made-up app so I can look at it."),
    assistantEntry(
      `The dev server is running at http://localhost:${existsSync(join(dir, "devserver-port")) ? readFileSync(join(dir, "devserver-port"), "utf8").trim() : "5173"}/ for you to try.`,
    ),
  ],
  // The opening of a made-up Grill, for the docs' Reading view picture (ticket 298): the Grill
  // Prompt sent, a file read, and the first question with a recommendation, which then waits
  // for the Owner.
  grill: () => [
    userEntry(
      "/grill-with-docs\n\nGrill me on this idea until we share a clear picture of it.\n\nIdea: Share sheet",
    ),
    toolUse("toolu_glossary", "Read", { file_path: "GLOSSARY.md" }),
    toolResult("toolu_glossary", "# Made-up glossary"),
    assistantEntry(
      "I read the glossary and the Idea's Issue. First question:\n\n**Where should Share sheet live?**\n\n- On each Idea's sheet, beside its Issue\n- In the TopBar, for the whole Workspace\n\nMy recommendation: the Idea's sheet, since what you share is one Idea.",
    ),
  ],
  // 45 turns, `made-up question 1` to `made-up question 45`, enough for three pages. Each
  // answer fits under its question on an iPhone's shorter screen as on a Pixel's (ticket 391),
  // so at the end the last question is in view on both.
  many: () =>
    Array.from({ length: 45 }, (_, n) => [
      userEntry(`made-up question ${n + 1}`),
      assistantEntry(`Made-up answer ${n + 1}:${" more made-up words".repeat(30)}`),
    ]).flat(),
};

/**
 * The status line's environment: as this program's, with `date` printing the second in
 * `status-line-second` when that file exists.
 */
function statusLineEnv() {
  const second = join(dir, "status-line-second");
  if (!existsSync(second)) return process.env;
  const bin = join(dir, "still-clock");
  mkdirSync(bin, { recursive: true });
  writeFileSync(
    join(bin, "date"),
    `#!/bin/sh\nprintf '%s\\n' '${readFileSync(second, "utf8").trim()}'\n`,
    { mode: 0o755 },
  );
  return { ...process.env, PATH: `${bin}:${process.env.PATH}` };
}

/**
 * The file `SessionStart` hooks may write shell code to, which runs before each Bash command
 * (hooks reference, "Persist environment variables"). Offered only while k-factory's list of
 * the Claude Code inputs it relies on names `CLAUDE_ENV_FILE` (ticket 527).
 */
const envFile = CLAUDE_CODE_INPUTS.hookVariables.includes("CLAUDE_ENV_FILE")
  ? `${log}.claude-env`
  : null;
if (envFile) writeFileSync(envFile, "");

/**
 * Runs `command` as Claude Code's Bash tool does: in the conversation's folder, the env file's
 * code first, with `CLAUDECODE` and `CLAUDE_CODE_CHILD_SESSION` set (environment variable
 * reference). A command that fails is Claude's to read, not the stand-in's end.
 */
function runBash(command) {
  const before = envFile ? readFileSync(envFile, "utf8") : "";
  // The stand-in's own log folder is no variable of Claude Code's.
  const { KF_TEST_LOG: _log, ...env } = process.env;
  spawnSync("/bin/sh", ["-c", `${before}\n${command}`], {
    env: { ...env, CLAUDECODE: "1", CLAUDE_CODE_CHILD_SESSION: "1" },
    stdio: "ignore",
  });
}

/**
 * Runs the `event` hooks given in `--settings`, as Claude Code does: each group whose matcher
 * matches the tool, with the event's JSON on stdin. `SessionStart` hooks get `CLAUDE_ENV_FILE`.
 */
function runHooks(event, payload) {
  // Only the events k-factory's list names, which CI checks the real Claude Code has (ticket 411).
  if (!CLAUDE_CODE_INPUTS.hookEvents.includes(event))
    throw new Error(`the stand-in fires ${event}, which the list doesn't name`);
  const groups = JSON.parse(settings).hooks?.[event] ?? [];
  // A tool's events match on its name; `StopFailure` matches on its error type.
  const matched = payload.tool_name ?? payload.error ?? "";
  for (const { matcher, hooks } of groups) {
    if (matcher && !new RegExp(`^(${matcher})$`).test(matched)) continue;
    for (const { command } of hooks) {
      try {
        execFileSync("/bin/sh", ["-c", command], {
          input: JSON.stringify({
            session_id: conversation,
            hook_event_name: event,
            ...payload,
          }),
          env:
            event === "SessionStart" && envFile
              ? { ...process.env, CLAUDE_ENV_FILE: envFile }
              : process.env,
        });
      } catch (error) {
        // A hook that exits without reading its input closes the pipe first; it still ran,
        // and a hook that failed is still a failure.
        if (error.code !== "EPIPE" || error.status !== 0) throw error;
      }
    }
  }
}

const hold = join(dir, "hold-ready");
const ready = () => {
  if (existsSync(hold)) return setTimeout(ready, 50);
  runHooks("SessionStart", startPayload(resume ? "resume" : "startup"));
  runStatusLine();
};
ready();
