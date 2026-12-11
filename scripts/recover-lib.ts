/**
 * `k-factory recover` (#153, ADR 0026): what to paste on the Host when the page is down. It
 * reads the database directly, so it works with the server stopped, and it changes nothing
 * unless asked to save.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { rescueBranch, saveToBranch } from "../src/server/recover.ts";
import { transcriptState } from "../src/server/recover-conversations.ts";
import { type ConversationRow, Store } from "../src/server/store.ts";
import { disablesAdvisor, launchFlags } from "../src/shared/launch-options.ts";

/** `text` as one shell word: single-quoted, with any `'` closed, escaped and reopened. */
export function shellQuote(text: string): string {
  return `'${text.replaceAll("'", "'\\''")}'`;
}

/** A shell word for `text`: as it is when that's safe, else quoted. */
function shellWord(text: string): string {
  return /^[\w.@:/=-]+$/.test(text) ? text : shellQuote(text);
}

/** The command that carries on in `conversation` in `folder`, with its Session's Launch options. */
export function carryOnCommand(folder: string, conversation: ConversationRow): string {
  const { launch } = conversation;
  return [
    `cd ${shellQuote(folder)} &&`,
    // As the launcher does: advisor off is an environment variable, not a flag.
    ...(disablesAdvisor(launch) ? ["CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1"] : []),
    `claude --resume ${conversation.conversationId}`,
    ...launchFlags(launch).map(shellWord),
  ].join(" ");
}

/** `2026-12-10 19:55 UTC`: the Host may be in any time zone, so the report says which. */
function utcTime(at: number): string {
  return `${new Date(at).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function withStore<T>(dataDir: string, use: (store: Store) => T): T {
  const store = new Store(dataDir);
  try {
    return use(store);
  } finally {
    store.close();
  }
}

function noData(dataDir: string): string | undefined {
  if (existsSync(join(dataDir, "k-factory.db"))) return undefined;
  return `No k-factory data in ${dataDir}: k-factory hasn't run on this Host, so there's nothing to recover`;
}

/**
 * Every Idea that had a conversation, per Workspace, with the commands to carry its work on.
 * `cli` is the shell word that runs this k-factory, so the save command pastes anywhere.
 */
export function recoveryReport(dataDir: string, cli = "scripts/k-factory"): string {
  const missing = noData(dataDir);
  if (missing) return `${missing}.\n`;
  return withStore(dataDir, (store) => {
    const lines = [
      "k-factory recover: commands that carry on each Idea's work, for a terminal on this Host.",
      "Printing them changes nothing.",
    ];
    let listed = false;
    for (const workspace of store.workspaces()) {
      const ideas = store
        .ideas()
        .filter((idea) => idea.workspaceId === workspace.id)
        .map((idea) => ({ idea, conversations: store.conversationsOfIdea(idea.id) }))
        .filter((listing) => listing.conversations.length > 0);
      if (ideas.length === 0) continue;
      listed = true;
      lines.push("", `${workspace.name} (${workspace.folder})`);
      for (const { idea, conversations } of ideas) {
        lines.push("", `  ${idea.issue ? `${idea.issue} ` : ""}${idea.title}`);
        lines.push("    Carry on in a conversation, newest first:");
        for (const conversation of conversations) {
          const facts = [
            utcTime(conversation.seenAt),
            conversation.stage,
            conversation.launch.model,
          ];
          if (transcriptState(conversation.transcript) === "missing") {
            facts.push("Transcript missing");
          }
          lines.push(`      ${facts.filter(Boolean).join(" · ")}`);
          lines.push(`        ${carryOnCommand(workspace.folder, conversation)}`);
        }
        lines.push("    Save the folder's unsaved work to a rescue branch:");
        lines.push(`      ${cli} recover save ${idea.id}`);
      }
    }
    if (!listed) lines.push("", "No Idea has had a Session yet.");
    return `${lines.join("\n")}\n`;
  });
}

/** Saves the Idea's Workspace folder's unsaved work to a rescue branch; returns the branch. */
export async function rescueIdea(dataDir: string, ideaId: string): Promise<string> {
  const missing = noData(dataDir);
  if (missing) throw new Error(missing);
  const { folder, issue } = withStore(dataDir, (store) => {
    const idea = store.idea(ideaId);
    return { folder: store.workspace(idea.workspaceId).folder, issue: idea.issue };
  });
  return saveToBranch(folder, rescueBranch(issue, new Date()));
}
