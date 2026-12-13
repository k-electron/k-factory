import { expect, test } from "vitest";
import { type SessionNoticeFacts, sessionNotice } from "../web/src/sessionNotice.ts";

/**
 * Ticket 174: the Session page shows at most one notice at a time, the most urgent first
 * (design language 3.2): the Session's own end (Stopped, Exited, ended), then a lost
 * conversation, then Waiting's notice over the Reading view. The rest show once it is dealt with.
 */

const none: SessionNoticeFacts = {
  stopped: false,
  exited: false,
  ended: false,
  conversationLost: false,
  waitingInReading: false,
};

test("with nothing to say, the page shows no notice of its own", () => {
  expect(sessionNotice(none)).toBeNull();
});

test("each notice shows when it is the only one", () => {
  expect(sessionNotice({ ...none, stopped: true })).toBe("stopped");
  expect(sessionNotice({ ...none, exited: true })).toBe("exited");
  expect(sessionNotice({ ...none, ended: true })).toBe("ended");
  expect(sessionNotice({ ...none, conversationLost: true })).toBe("conversation-lost");
  expect(sessionNotice({ ...none, waitingInReading: true })).toBe("waiting");
});

test("the Session's own end outranks a lost conversation, which outranks Waiting", () => {
  const everything: SessionNoticeFacts = {
    stopped: true,
    exited: true,
    ended: true,
    conversationLost: true,
    waitingInReading: true,
  };
  expect(sessionNotice(everything)).toBe("stopped");
  expect(sessionNotice({ ...everything, stopped: false })).toBe("exited");
  expect(sessionNotice({ ...everything, stopped: false, exited: false })).toBe("ended");
  expect(
    sessionNotice({ ...everything, stopped: false, exited: false, ended: false }),
  ).toBe("conversation-lost");
});

test("once the more urgent notice is dealt with, the next one shows", () => {
  const exitedAndLost = { ...none, exited: true, conversationLost: true };
  expect(sessionNotice(exitedAndLost)).toBe("exited");
  // Its terminal gone too: the end still shows, as "ended".
  expect(sessionNotice({ ...exitedAndLost, exited: false, ended: true })).toBe("ended");
  // Carried on or seen: the lost conversation's notice waits no longer.
  expect(sessionNotice({ ...exitedAndLost, exited: false })).toBe("conversation-lost");
});
