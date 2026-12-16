import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * Ticket 144: what the Compose field sends reaches the Session's own Claude Code through its
 * tmux pane, as one paste and then Enter; a draft carried to the Terminal view is pasted unsent.
 */
let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

/**
 * Opens a Grill Session, waits until its Claude Code is ready, and sends one line, so the Grill
 * Prompt typed into its input is cleared away and the input is empty.
 */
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
  await h.send(sessionId, "first");
  await eventually(async () => expect(await h.screen(sessionId)).toContain("got: first"));
  return sessionId;
}

const sendMessage = (sessionId: string, body: unknown) =>
  h.api<{ error?: string }>("POST", `/api/sessions/${sessionId}/messages`, body);
const carryDraft = (sessionId: string, body: unknown) =>
  h.api<{ error?: string }>("POST", `/api/sessions/${sessionId}/draft`, body);

/** The lines the stand-in Claude Code was sent, Enter by Enter. */
const sentLines = () => (h.launches()[0]?.input ?? "").split("\n").slice(0, -1);

async function stateOf(sessionId: string) {
  return (await h.state()).sessions.find((s) => s.id === sessionId)?.state;
}

async function attentionOf(sessionId: string) {
  return (await h.state()).sessions.find((s) => s.id === sessionId)?.attention;
}

describe("sending a message from the Compose field", () => {
  test("pastes the text into the Session's Claude Code, then presses Enter", async () => {
    const sessionId = await openSession();
    const sent = await sendMessage(sessionId, { text: "hello from the web" });
    expect(sent.status).toBe(204);
    await eventually(() => expect(sentLines()).toEqual(["first", "hello from the web"]));
    // A paste, not typing, so Claude Code takes it whole.
    expect(h.launches()[0]?.pastes.at(-1)).toBe("hello from the web");
  });

  test("keeps line breaks as line breaks: the message goes as one", async () => {
    const sessionId = await openSession();
    await sendMessage(sessionId, { text: "one\ntwo\n\nthree" });
    const screen = await eventually(async () => {
      const shown = await h.screen(sessionId);
      expect(shown).toContain("got: one");
      return shown;
    });
    await pause(300);
    // Each Enter answers "got: <line>": one for the first line, one for the whole message.
    expect((await h.screen(sessionId)).match(/got: /g)).toHaveLength(2);
    expect(screen).not.toMatch(/got: (two|three)/);
    expect(h.launches()[0]?.pastes.at(-1)).toBe("one\ntwo\n\nthree");
  });

  test("is refused once Claude Code has exited, and sends nothing", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "/exit");
    await eventually(async () => expect(await stateOf(sessionId)).toBe("exited"));
    const sent = await sendMessage(sessionId, { text: "too late" });
    expect(sent.status).toBe(409);
    expect(sent.body.error).toMatch(/exited/i);
    // It says what to do next (design language 4).
    expect(sent.body.error).toMatch(/Carry on/);
  });

  test("is refused while the Session is Waiting, saying to answer in the terminal, and sends nothing", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "/ask");
    await eventually(async () => expect(await attentionOf(sessionId)).toBe("waiting"));
    const pastes = h.launches()[0]?.pastes.length;
    const sent = await sendMessage(sessionId, { text: "would answer the dialog" });
    expect(sent.status).toBe(409);
    expect(sent.body.error).toMatch(/answer .* in the terminal/i);
    await pause(200);
    expect(h.launches()[0]?.pastes.length).toBe(pastes);

    // Once Claude Code carries on, Send works again.
    await h.send(sessionId, "go on");
    await eventually(async () => expect(await attentionOf(sessionId)).toBeNull());
    expect((await sendMessage(sessionId, { text: "now" })).status).toBe(204);
  });

  test("is refused for a Stopped Session", async () => {
    const sessionId = await openSession();
    await h.api("DELETE", `/api/sessions/${sessionId}`);
    const sent = await sendMessage(sessionId, { text: "too late" });
    expect(sent.status).toBe(409);
    expect(sent.body.error).toMatch(/stopped/i);
    expect(sent.body.error).toMatch(/Carry on/);
  });

  test("is refused, not failed, when the Session is closed while the message waits (#782)", async () => {
    const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
      .body;
    const idea = (
      await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "T" })
    ).body;
    const release = h.holdReady();
    const { sessionId } = (
      await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea.id}/moves`, {
        to: (await h.state()).stages[0]?.id,
      })
    ).body;
    // The message waits for the Grill Prompt owed to a Claude Code not yet ready.
    const sending = sendMessage(sessionId, { text: "too late" });
    await pause(300);
    await h.api("DELETE", `/api/sessions/${sessionId}`);
    release();
    const sent = await sending;
    expect(sent.status).toBe(409);
    expect(sent.body.error).toMatch(/stopped/i);
  });

  test("needs text, and a Session that exists", async () => {
    const sessionId = await openSession();
    expect((await sendMessage(sessionId, { text: "  \n " })).status).toBe(400);
    expect((await sendMessage(sessionId, {})).status).toBe(400);
    expect((await sendMessage("nope", { text: "hi" })).status).toBe(404);
    await pause(200);
    expect(sentLines()).toEqual(["first"]);
  });
});

describe("carrying a draft into the Terminal view", () => {
  test("pastes the draft into Claude Code's input and sends nothing", async () => {
    const sessionId = await openSession();
    const carried = await carryDraft(sessionId, { text: "half a\nthought" });
    expect(carried.status).toBe(204);
    await eventually(async () => expect(await h.screen(sessionId)).toContain("thought"));
    await pause(300);
    expect(sentLines()).toEqual(["first"]);
    expect(h.launches()[0]?.pastes.at(-1)).toBe("half a\nthought");
  });

  test("is refused once Claude Code has exited", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "/exit");
    await eventually(async () => expect(await stateOf(sessionId)).toBe("exited"));
    expect((await carryDraft(sessionId, { text: "kept" })).status).toBe(409);
  });

  test("is refused while the Session is Waiting, so the draft can't answer its dialog", async () => {
    const sessionId = await openSession();
    await h.send(sessionId, "/ask");
    await eventually(async () => expect(await attentionOf(sessionId)).toBe("waiting"));
    const pastes = h.launches()[0]?.pastes.length;
    const carried = await carryDraft(sessionId, { text: "kept" });
    expect(carried.status).toBe(409);
    expect(carried.body.error).toMatch(/answer .* in the terminal/i);
    await pause(200);
    expect(h.launches()[0]?.pastes.length).toBe(pastes);
  });
});
