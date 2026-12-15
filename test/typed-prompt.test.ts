import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * Ticket 668: while a Prompt k-factory typed waits unsent in Claude Code's input, the Session
 * says so, and a message from the Compose field goes under it after a blank line, never glued
 * onto its end. Once a message is sent, the Prompt no longer waits.
 */
let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

/** Opens a Grill Session by a Move, its Prompt typed in and unsent, and waits for it. */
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

const promptTyped = async (sessionId: string) =>
  (await h.state()).sessions.find((s) => s.id === sessionId)?.promptTyped;

const sendMessage = (sessionId: string, text: string) =>
  h.api("POST", `/api/sessions/${sessionId}/messages`, { text });

test("a Session opened with its Prompt typed says so, and stops once a message is sent", async () => {
  const sessionId = await openSession();
  await eventually(async () => expect(await promptTyped(sessionId)).toBe(true));

  // The Owner sends the Prompt in the Terminal view.
  await h.send(sessionId, "/grill-with-docs");
  await eventually(async () => expect(await promptTyped(sessionId)).toBe(false));
});

test("a message sent while the Prompt waits goes under it after a blank line", async () => {
  const sessionId = await openSession();
  await eventually(async () => expect(await promptTyped(sessionId)).toBe(true));

  expect((await sendMessage(sessionId, "Stream the rows first")).status).toBe(204);
  await eventually(() =>
    expect(h.launches()[0]?.pastes.at(-1)).toBe("\n\nStream the rows first"),
  );
  await eventually(async () => expect(await promptTyped(sessionId)).toBe(false));

  // With nothing waiting, the next message is pasted as it is.
  await sendMessage(sessionId, "and the header after");
  await eventually(() =>
    expect(h.launches()[0]?.pastes.at(-1)).toBe("and the header after"),
  );
});

test("a draft carried to the Terminal view while the Prompt waits goes under it too", async () => {
  const sessionId = await openSession();
  await eventually(async () => expect(await promptTyped(sessionId)).toBe(true));

  await h.api("POST", `/api/sessions/${sessionId}/draft`, { text: "half a thought" });
  await eventually(() =>
    expect(h.launches()[0]?.pastes.at(-1)).toBe("\n\nhalf a thought"),
  );
  // Still unsent: the Prompt and the draft wait together, so the Prompt still waits.
  expect(await promptTyped(sessionId)).toBe(true);
});
