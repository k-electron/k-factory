import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Idea, Workspace } from "../src/shared/api.ts";
import {
  type TranscriptItem,
  type TranscriptPage,
  transcriptPath,
} from "../src/shared/transcript.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * #141: a Session's Transcript, read through the path its Claude Code's `SessionStart` hook
 * reported, as the Reading view asks for it.
 */
let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

/** Opens a Grill Session and waits until its Claude Code is ready. */
async function openSession(): Promise<string> {
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
    .body;
  const idea = (
    await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "T" })
  ).body;
  const grill = (await h.state()).stages[0];
  const { sessionId } = (
    await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea.id}/moves`, {
      to: grill?.id,
    })
  ).body;
  await eventually(async () => expect(await h.screen(sessionId)).toContain("/grill"));
  return sessionId;
}

async function transcript(sessionId: string, before?: string): Promise<TranscriptPage> {
  const response = await h.api<TranscriptPage>("GET", transcriptPath(sessionId, before));
  expect(response.status).toBe(200);
  return response.body;
}

/** The latest page's turns, once the transcript holds `last`, a reply's text or a matcher. */
async function turnsEndingWith(sessionId: string, last: unknown) {
  return eventually(async () => {
    const page = await transcript(sessionId);
    if (page.status !== "ok") throw new Error(`answered ${page.status}`);
    expect(page.turns.at(-1)?.items.at(-1)).toMatchObject({ text: last });
    return page.turns;
  });
}

const ofKind = <K extends TranscriptItem["kind"]>(items: TranscriptItem[], kind: K) =>
  items.filter(
    (item): item is Extract<TranscriptItem, { kind: K }> => item.kind === kind,
  );

/** A page's prompts, in order. */
const promptsOf = (page: TranscriptPage) =>
  page.status === "ok"
    ? ofKind(
        page.turns.flatMap((t) => t.items),
        "prompt",
      ).map((p) => p.text)
    : [];

/** The cursor to the page before `page`, once there is one. */
function cursorOf(page: TranscriptPage): string {
  if (page.status !== "ok" || page.before === null) throw new Error("no page before");
  return page.before;
}

describe("a Session's Transcript", () => {
  test("holds the Owner's messages and Claude's replies, latest last", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "/transcript basic");
    await h.send(sessionId, "what is left to do");

    const turns = await turnsEndingWith(
      sessionId,
      "Made-up reply to: what is left to do",
    );
    expect(turns.at(-1)?.items).toEqual([
      { kind: "prompt", text: "what is left to do" },
      { kind: "reply", text: "Made-up reply to: what is left to do" },
    ]);
    expect(
      ofKind(
        turns.flatMap((t) => t.items),
        "prompt",
      ).map((p) => p.text),
    ).toEqual([
      "Please tidy the made-up notes.",
      "And the second list?",
      "what is left to do",
    ]);
    // Bookkeeping is hidden, however long its line; an entry type nobody knows shows raw.
    const raw = ofKind(
      turns.flatMap((t) => t.items),
      "raw",
    );
    expect(raw).toHaveLength(1);
    expect(raw[0]?.json).toContain("kf-unknown-entry");
  });

  test("folds a turn's thinking and tool calls, each with its result", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "/transcript tools");
    const turns = await turnsEndingWith(sessionId, "Checked the made-up project.");
    const items = turns.at(-1)?.items ?? [];

    expect(ofKind(items, "thinking")).toEqual([
      { kind: "thinking", text: "Made-up thinking." },
    ]);
    const tools = ofKind(items, "tool");
    expect(tools.map((tool) => [tool.name, tool.summary])).toEqual([
      ["Bash", "git status"],
      ["Read", "/project/missing.txt"],
      ["Agent", "Look around the made-up project"],
      ["Bash", "cat made-up.log"],
    ]);
    expect(tools[0]?.input).toEqual({
      form: "command",
      command: "git status\ngit log -1",
    });
    expect(tools[0]?.result).toEqual({
      text: "On branch made-up\nnothing to commit",
      isError: false,
      truncated: false,
    });
    expect(tools[1]?.result).toMatchObject({ isError: true });
    expect(tools[2]?.result?.text).toBe("Made-up agent summary.");
    expect(tools[3]?.result?.truncated).toBe(true);
    // The subagent's own words stay out; a line that isn't JSON shows raw.
    expect(JSON.stringify(items)).not.toContain("subagent's own");
    expect(ofKind(items, "raw").map((r) => r.json)).toEqual([
      expect.stringContaining("is cut off"),
    ]);
  });

  test("of a conversation with no messages yet, has no turns", async () => {
    const sessionId = await openSession();
    expect(await eventually(() => transcript(sessionId))).toEqual({
      status: "ok",
      turns: [],
      before: null,
      since: expect.any(String),
    });
  });

  test("follows the conversation to a new one on /clear", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "before the clear");
    await turnsEndingWith(sessionId, "Made-up reply to: before the clear");
    await h.send(sessionId, "/clear");
    await eventually(async () =>
      expect(await transcript(sessionId)).toEqual({
        status: "ok",
        turns: [],
        before: null,
        since: expect.any(String),
      }),
    );
    await h.send(sessionId, "after the clear");
    const turns = await turnsEndingWith(sessionId, "Made-up reply to: after the clear");
    expect(turns).toHaveLength(1);
  });

  test("asks for a restart when Claude Code reported no transcript", async () => {
    writeFileSync(join(h.root, "claude-log", "no-transcript-path"), "");
    const sessionId = await openSession();
    expect(await transcript(sessionId)).toEqual({ status: "restart" });
  });

  test("ignores a reported transcript not named for the conversation", async () => {
    writeFileSync(join(h.root, "claude-log", "misnamed-transcript-path"), "");
    const sessionId = await openSession();
    await h.send(sessionId, "anything");
    await eventually(async () =>
      expect((await h.launches())[0]?.input).toContain("anything"),
    );
    expect(await transcript(sessionId)).toEqual({ status: "restart" });
  });

  test("of a Session the Host doesn't hold, is not found", async () => {
    const response = await h.api("GET", "/api/sessions/nope/transcript");
    expect(response.status).toBe(404);
  });

  test("joins its pages with no turn lost or repeated, back to the first, which has no cursor", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "/transcript many");
    await turnsEndingWith(sessionId, expect.stringContaining("Made-up answer 45:"));

    const pages: string[][] = [];
    let page = await transcript(sessionId);
    pages.unshift(promptsOf(page));
    while (page.status === "ok" && page.before !== null) {
      page = await transcript(sessionId, page.before);
      pages.unshift(promptsOf(page));
    }
    expect(pages.length).toBeGreaterThanOrEqual(3);
    expect(pages.flat()).toEqual(
      Array.from({ length: 45 }, (_, n) => `made-up question ${n + 1}`),
    );
  });

  test("answers changed for a cursor its file no longer reaches: after /clear, or once it shrank", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "/transcript many");
    await turnsEndingWith(sessionId, expect.stringContaining("Made-up answer 45:"));
    const old = cursorOf(await transcript(sessionId));

    // A new conversation that starts as the old one did: only the cursor tells them apart.
    await h.send(sessionId, "/clear");
    await h.send(sessionId, "/transcript many");
    await h.send(sessionId, "a message in the new conversation");
    await turnsEndingWith(
      sessionId,
      "Made-up reply to: a message in the new conversation",
    );
    expect(await transcript(sessionId, old)).toEqual({ status: "changed" });

    const current = cursorOf(await transcript(sessionId));
    await h.send(sessionId, "/shrink-transcript");
    await eventually(async () =>
      expect(await transcript(sessionId, current)).toEqual({ status: "changed" }),
    );
  });
});
