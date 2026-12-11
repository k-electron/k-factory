import { draftsById } from "./drafts.ts";

/**
 * What the Owner has written in a Session's Compose field and not sent (ticket 144): a draft
 * this Device keeps per Session in browser storage, so it outlives a reload (design language
 * 3.5). Nothing about it reaches the Host until it is sent or carried into the terminal.
 */

/**
 * The longest draft kept across a reload, a few dozen pages of text. A longer one stays in the
 * field for the page, so one draft can't crowd the others out of the Device's small storage.
 */
export const COMPOSE_DRAFT_MAX_CHARS = 50_000;

const drafts = draftsById({ name: "compose-drafts", maxChars: COMPOSE_DRAFT_MAX_CHARS });

/** The Session's draft, "" when there is none. */
export const useComposeDraft = (sessionId: string): string => drafts.use(sessionId);

/** The Session's draft now, outside a render. */
export const composeDraft = (sessionId: string): string => drafts.get(sessionId);

/** Keeps `text` as the Session's draft; "" forgets it. */
export const setComposeDraft = (sessionId: string, text: string): void =>
  drafts.set(sessionId, text);

/** Forgets the drafts of Sessions that have gone. */
export const forgetComposeDraftsOfMissing = (present: ReadonlySet<string>): void =>
  drafts.forgetMissing(present);
