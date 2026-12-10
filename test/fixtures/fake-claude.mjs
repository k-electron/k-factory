#!/usr/bin/env node
// Stands in for `claude` in the tests. It records its arguments, working folder and whether the
// advisor tool is disabled. Like Claude Code it reads keys raw with bracketed paste on: Enter
// (CR) sends the line, a line feed (Ctrl+J) is a new line in the input, Backspace (DEL)
// deletes the last character, Ctrl+U clears the input. It runs the `SessionStart` hooks given in `--settings` once it is ready, unless
// `$KF_TEST_LOG/hold-ready` exists, in which case it waits until that file is gone.
// Like Claude Code, it saves a conversation only once a line is sent: `--resume` fails with
// exit 1 when nothing was saved, and `--session-id` fails with exit 1 on an id that was.
// `/print N` prints N numbered lines, `line-001-end` on, for scrollback to scroll through.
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
  process.stdout.write(`\r\ngot: ${line.replaceAll("\n", "\r\n")}\r\n`);
  const print = line.match(/^\/print (\d+)$/);
  if (print) {
    // Fills the pane with numbered lines, so tests have scrollback to scroll through.
    for (let n = 1; n <= Number(print[1]); n++) {
      process.stdout.write(`line-${String(n).padStart(3, "0")}-end\r\n`);
    }
  }
  if (line === "/sample") {
    // PROTOTYPE (#78): a screen in the shape of Claude Code's, to judge each theme's terminal
    // colours: the 16 ANSI colours, box drawing, bold and dim, and Claude's own truecolour.
    const e = (code, text) => `\x1b[${code}m${text}\x1b[0m`;
    process.stdout.write("\x1b[2J\x1b[H");
    const rows = [
      e("38;2;215;119;87", "╭──────────────────────────────────╮"),
      `${e("38;2;215;119;87", "│")} ${e("38;2;215;119;87", "✻")} ${e(1, "Welcome to Claude Code")}         ${e("38;2;215;119;87", "│")}`,
      e("38;2;215;119;87", "╰──────────────────────────────────╯"),
      "",
      `${e(32, "⏺")} ${e(1, "Read")}(GLOSSARY.md)`,
      `  ${e(90, "⎿  Read 84 lines")}`,
      `${e(32, "⏺")} ${e(1, "Update")}(web/src/index.css)`,
      `  ${e(90, "⎿  1 addition and 1 removal")}`,
      `   ${e(31, "12 - --background: oklch(0.2 0 0);")}`,
      `   ${e(32, "12 + --background: var(--base);")}`,
      `${e(32, "⏺")} ${e(1, "Bash")}(pnpm check:all)`,
      `  ${e(90, "⎿")}  ${e(92, "✓")} 255 passed  ${e(33, "⚠")} ${e(33, "1 warning")}  ${e(91, "✗ 0 failed")}`,
      "",
      `${e(36, "?")} ${e(1, "Which theme should k-factory use?")}`,
      `  ${e(35, "❯ 1. Primer")}`,
      `    2. Catppuccin   ${e(2, "(dim)")}`,
      `    3. Rosé Pine    ${e(34, "blue")} ${e(94, "bright blue")}`,
      `    4. Flexoki      ${e(96, "bright cyan")} ${e(95, "magenta")}`,
      "",
      ["30", "31", "32", "33", "34", "35", "36", "37"]
        .map((c) => e(`${c};7`, " ██ "))
        .join(""),
      ["90", "91", "92", "93", "94", "95", "96", "97"]
        .map((c) => e(`${c};7`, " ██ "))
        .join(""),
    ];
    process.stdout.write(`${rows.join("\r\n")}\r\n`);
  }
  if (line === "/exit") {
    // Like Claude Code's /exit: the program ends, and its pane is left behind.
    process.stdout.write("fake claude exited\r\n");
    process.exit(0);
  }
  process.stdout.write("> ");
}

const hold = join(dir, "hold-ready");
const ready = () => {
  if (existsSync(hold)) return setTimeout(ready, 50);
  const groups = JSON.parse(settings).hooks?.SessionStart ?? [];
  for (const { hooks } of groups) {
    for (const { command } of hooks) {
      try {
        execFileSync("/bin/sh", ["-c", command], {
          input: JSON.stringify({
            session_id: conversation,
            source: resume ? "resume" : "startup",
          }),
        });
      } catch (error) {
        // A hook that exits without reading its input closes the pipe first; it still ran,
        // and a hook that failed is still a failure.
        if (error.code !== "EPIPE" || error.status !== 0) throw error;
      }
    }
  }
};
ready();
