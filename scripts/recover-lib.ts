/**
 * `k-factory recover` (#153, ADR 0026): what to paste on the Host when the page is down. It
 * reads the database directly, so it works with the server stopped, and it changes nothing
 * unless asked to save.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { rescueBranch, saveToBranch, transcriptState } from "../src/server/recover.ts";
import { type ConversationRow, Store } from "../src/server/store.ts";
import { launchFlags } from "../src/shared/launch-options.ts";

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
  const flags = launchFlags(conversation.launch).map(shellWord);
  return [
    `cd ${shellQuote(folder)} && claude --resume ${conversation.conversationId}`,
    ...flags,
  ].join(" ");
}

/** `2026-12-10 19:55 UTC`: the Host may be in any time zone, so the report says which. */
function when(at: number): string {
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

const hasData = (dataDir: string) => existsSync(join(dataDir, "k-factory.db"));

/** Every Idea that had a conversation, per Workspace, with the commands to carry its work on. */
export function recoveryReport(dataDir: string, _cli = "scripts/k-factory"): string {
  if (!hasData(dataDir)) return `No k-factory data in ${dataDir}.\n`;
  return withStore(dataDir, (store) => {
    const lines = [
      "k-factory recover: commands that carry on each Idea's work, for a terminal on this Mac.",
      "Printing them changes nothing.",
    ];
    let any = false;
    for (const workspace of store.workspaces()) {
      const ideas = store
        .ideas()
        .filter((idea) => idea.workspaceId === workspace.id)
        .map((idea) => ({ idea, conversations: store.conversationsOfIdea(idea.id) }))
        .filter((each) => each.conversations.length > 0);
      if (ideas.length === 0) continue;
      any = true;
      lines.push("", `${workspace.name} (${workspace.folder})`);
      for (const { idea, conversations } of ideas) {
        lines.push("", `  ${idea.issue ? `${idea.issue} ` : ""}${idea.title}`);
        lines.push("    Carry on in a conversation, newest first:");
        for (const conversation of conversations) {
          const facts = [
            when(conversation.seenAt),
            conversation.stage,
            conversation.launch.model,
          ];
          if (transcriptState(conversation.transcript) === "missing") {
            facts.push("transcript missing");
          }
          lines.push(`      ${facts.filter(Boolean).join(" · ")}`);
          lines.push(`        ${carryOnCommand(workspace.folder, conversation)}`);
        }
        lines.push("    Save the folder's unsaved work to a rescue branch:");
        lines.push(`      k-factory recover save ${idea.id}`);
      }
    }
    if (!any) lines.push("", "No Idea has had a Session yet.");
    return `${lines.join("\n")}\n`;
  });
}

/** Saves the Idea's Workspace folder's unsaved work to a rescue branch; returns the branch. */
export async function rescueIdea(dataDir: string, ideaId: string): Promise<string> {
  if (!hasData(dataDir)) throw new Error(`No k-factory data in ${dataDir}`);
  const { folder, issue } = withStore(dataDir, (store) => {
    const idea = store.idea(ideaId);
    return { folder: store.workspace(idea.workspaceId).folder, issue: idea.issue };
  });
  return saveToBranch(folder, rescueBranch(issue, new Date()));
}
