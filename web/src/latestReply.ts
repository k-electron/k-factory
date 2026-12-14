/** The agent's latest reply, as the Idea sheet's Session row shows it (ticket 454, ticket 179). */
import { useEffect, useState } from "react";
import type { Session } from "../../src/shared/api.ts";
import type { TranscriptPage } from "../../src/shared/transcript.ts";
import { api } from "./api";

/** What the row's reply slot says: the reply, that there is none yet, or why it can't be read. */
export type LatestReply =
  | { kind: "loading" }
  | { kind: "reply"; text: string }
  | { kind: "words"; text: string };

export const NO_REPLY_YET = "No reply yet.";

const UNREADABLE: LatestReply = {
  kind: "words",
  text: "The conversation can't be read.",
};

/** The last reply on a Transcript page, newest turn first, or why there is none. */
export function latestReplyOf(page: TranscriptPage): LatestReply {
  if (page.status === "restart")
    return { kind: "words", text: "Carry on this Session to read its conversation." };
  if (page.status !== "ok") return UNREADABLE;
  for (const turn of [...page.turns].reverse())
    for (const item of [...turn.items].reverse())
      if (item.kind === "reply" && item.text.trim() !== "")
        return { kind: "reply", text: item.text.trim() };
  return { kind: "words", text: NO_REPLY_YET };
}

/**
 * Session `session`'s latest reply, read again whenever the Host says the Session changed: its
 * context fill, attention or state move as its turns do. The Transcript follow stays the Reading
 * view's, which beside a wide terminal shows at the same time (grill question 8).
 */
export function useLatestReply(session: Session): LatestReply {
  const [reply, setReply] = useState<LatestReply>({ kind: "loading" });
  const changed = JSON.stringify([
    session.state,
    session.attention,
    session.finished,
    session.context,
  ]);
  useEffect(() => {
    // `changed` only says when to read again; the read needs nothing from it.
    void changed;
    let current = true;
    api.transcript(session.id).then(
      (page) => current && setReply(latestReplyOf(page)),
      // A failed read keeps a reply the row showed; it is read again on the next change.
      () => current && setReply((shown) => (shown.kind === "reply" ? shown : UNREADABLE)),
    );
    return () => {
      current = false;
    };
  }, [session.id, changed]);
  return reply;
}
