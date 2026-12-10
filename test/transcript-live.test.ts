import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Idea, Workspace } from "../src/shared/api.ts";
import {
  type TranscriptItem,
  type TranscriptPage,
  transcriptPath,
  transcriptSincePath,
} from "../src/shared/transcript.ts";
import { eventually, type Harness, LOGIN, pause, startHarness } from "./harness.ts";

/**
 * Ticket 143: the Reading view follows the conversation live. While a Device reads a Session,
 * the changes stream tells it each time the Session's Transcript changes, and the turns since
 * the latest page's start can be asked for, so new turns merge in under the ones shown.
 */
let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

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

/**
 * Opens the changes stream as a Device reading `sessionId` does, and counts the Transcript
 * changes it is told of.
 */
async function readLive(sessionId: string) {
  const controller = new AbortController();
  const response = await fetch(
    `${h.base}/api/events?transcript=${encodeURIComponent(sessionId)}`,
    { headers: { "tailscale-user-login": LOGIN }, signal: controller.signal },
  );
  if (response.body === null) throw new Error("The events stream has no body");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const told = { count: 0 };
  void (async () => {
    for (;;) {
      const { value, done } = await reader
        .read()
        .catch(() => ({ value: "", done: true }));
      if (done) return;
      told.count += value.split("event: transcript").length - 1;
    }
  })();
  return { told, close: () => controller.abort() };
}

async function page(path: string): Promise<TranscriptPage> {
  const response = await h.api<TranscriptPage>("GET", path);
  expect(response.status).toBe(200);
  return response.body;
}

const promptsOf = (page: TranscriptPage) =>
  page.status === "ok"
    ? page.turns
        .flatMap((turn) => turn.items)
        .filter(
          (item): item is Extract<TranscriptItem, { kind: "prompt" }> =>
            item.kind === "prompt",
        )
        .map((item) => item.text)
    : [];

function sinceOf(page: TranscriptPage): string {
  if (page.status !== "ok") throw new Error(`answered ${page.status}`);
  return page.since;
}

describe("a Session's Transcript, live", () => {
  test("a Device reading it is told each time a turn lands", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "first message");
    await eventually(async () =>
      expect(promptsOf(await page(transcriptPath(sessionId)))).toEqual(["first message"]),
    );
    const live = await readLive(sessionId);
    try {
      await eventually(() => expect(live.told.count).toBeGreaterThanOrEqual(1));
      await pause(400);
      const before = live.told.count;
      await h.send(sessionId, "second message");
      await eventually(() => expect(live.told.count).toBeGreaterThan(before));
    } finally {
      live.close();
    }
  });

  test("a Device reading it is told when Claude Code moves to another conversation", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "before the clear");
    await eventually(async () =>
      expect(promptsOf(await page(transcriptPath(sessionId)))).toEqual([
        "before the clear",
      ]),
    );
    const live = await readLive(sessionId);
    try {
      await eventually(() => expect(live.told.count).toBeGreaterThanOrEqual(1));
      await pause(400);
      const before = live.told.count;
      // The new conversation has no file yet: only its reported path tells of it.
      await h.send(sessionId, "/clear");
      await eventually(() => expect(live.told.count).toBeGreaterThan(before));
    } finally {
      live.close();
    }
  });

  test("a Device not reading it is told of no Transcript change", async () => {
    const sessionId = await openSession();
    const live = await readLive("another-session");
    try {
      await h.send(sessionId, "a message nobody reads live");
      await eventually(async () =>
        expect(promptsOf(await page(transcriptPath(sessionId)))).toEqual([
          "a message nobody reads live",
        ]),
      );
      await pause(400);
      // Only the one a stream opens with, so a Device that reconnects catches up.
      expect(live.told.count).toBe(1);
    } finally {
      live.close();
    }
  });

  test("the turns since the latest page's start hold it and every turn after it", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "/transcript many");
    await eventually(async () =>
      expect(promptsOf(await page(transcriptPath(sessionId))).at(-1)).toBe(
        "made-up question 45",
      ),
    );
    const latest = await page(transcriptPath(sessionId));
    const shown = promptsOf(latest);

    await h.send(sessionId, "one more");
    await h.send(sessionId, "and another");
    const since = await eventually(async () => {
      const answer = await page(transcriptSincePath(sessionId, sinceOf(latest)));
      expect(promptsOf(answer)).toEqual([...shown, "one more", "and another"]);
      return answer;
    });
    // The same start, so the page before is the latest page's, and asking again works.
    expect(since).toMatchObject({
      status: "ok",
      since: sinceOf(latest),
      before: latest.status === "ok" ? latest.before : undefined,
    });
  });

  test("the turns since the start of a short conversation are all of it", async () => {
    const sessionId = await openSession();
    const empty = await eventually(async () => {
      const answer = await page(transcriptPath(sessionId));
      expect(answer).toMatchObject({ status: "ok", turns: [], before: null });
      return answer;
    });
    await h.send(sessionId, "the first message");
    await eventually(async () =>
      expect(
        promptsOf(await page(transcriptSincePath(sessionId, sinceOf(empty)))),
      ).toEqual(["the first message"]),
    );
  });

  test("the turns since a start in another conversation answer changed", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "before the clear");
    const old = await eventually(async () => {
      const answer = await page(transcriptPath(sessionId));
      expect(promptsOf(answer)).toEqual(["before the clear"]);
      return answer;
    });
    await h.send(sessionId, "/clear");
    await h.send(sessionId, "after the clear");
    await eventually(async () =>
      expect(promptsOf(await page(transcriptPath(sessionId)))).toEqual([
        "after the clear",
      ]),
    );
    expect(await page(transcriptSincePath(sessionId, sinceOf(old)))).toEqual({
      status: "changed",
    });
  });

  test("Stop and UserPromptSubmit nudge the Session, as the file can trail the screen", async () => {
    const sessionId = await openSession();
    const turnsNudged = async () => (await h.tmux.held()).get(sessionId)?.nudges ?? 0;
    const before = await turnsNudged();
    await h.send(sessionId, "a message");
    // One as it is sent, one as it is answered.
    await eventually(async () => expect(await turnsNudged()).toBe(before + 2));
  });
});
