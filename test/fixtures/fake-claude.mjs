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
// `/bell` rings the terminal bell.
// `/red` prints `red-mark` in the palette's red (ANSI 1).
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.env.KF_TEST_LOG;
const log = join(dir, String(process.pid));
const args = process.argv.slice(2);
writeFileSync(`${log}.cwd`, `${process.cwd()}\n`);
writeFileSync(`${log}.args`, args.map((arg) => `${arg}\0`).join(""));
writeFileSync(`${log}.env`, process.env.CLAUDE_CODE_DISABLE_ADVISOR_TOOL ?? "");

let conversation = "";
let resume = false;
let settings = "{}";
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--resume") {
    resume = true;
    conversation = args[++i];
  } else if (arg === "--session-id") conversation = args[++i];
  else if (arg === "--settings") settings = args[++i];
  else if (["--model", "--effort", "--advisor"].includes(arg)) i++;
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

function send() {
  const line = input;
  input = "";
  writeFileSync(saved, "");
  appendFileSync(`${log}.input`, `${line}\n`);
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
  // Text in the terminal palette's red, for checking the palette the terminal draws in (#125).
  if (line === "/red") process.stdout.write("\x1b[31mred-mark\x1b[0m\r\n");
  // The pane's size as the line is read, asked of the terminal itself rather than waiting
  // for the resize signal (#52).
  if (line === "/size") {
    const [cols, rows] = process.stdout.getWindowSize();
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
      runHooks("SessionStart", { source: "compact" });
    },
  }[line];
  if (stopsForTheOwner) {
    stopsForTheOwner();
    process.stdout.write("Do you want to proceed?\r\n");
    return;
  }
  if (line === "/exit") {
    // Like Claude Code's /exit: the program ends, and its pane is left behind.
    process.stdout.write("fake claude exited\r\n");
    process.exit(0);
  }
  runHooks("Stop", {});
  process.stdout.write("> ");
}

/**
 * Runs the `event` hooks given in `--settings`, as Claude Code does: each group whose matcher
 * matches the tool, with the event's JSON on stdin.
 */
function runHooks(event, payload) {
  const groups = JSON.parse(settings).hooks?.[event] ?? [];
  for (const { matcher, hooks } of groups) {
    if (matcher && !new RegExp(`^(${matcher})$`).test(payload.tool_name ?? "")) continue;
    for (const { command } of hooks) {
      try {
        execFileSync("/bin/sh", ["-c", command], {
          input: JSON.stringify({
            session_id: conversation,
            hook_event_name: event,
            ...payload,
          }),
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
  runHooks("SessionStart", { source: resume ? "resume" : "startup" });
};
ready();
