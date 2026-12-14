import { draftsById } from "./drafts.ts";

/**
 * A decision's title typed in the New decision Dialog before the child exists (ticket 255,
 * Storyboard 8, step 2): a draft this Device keeps per parent Idea, so closing the Dialog or a
 * reload doesn't lose it (design language 3.5, 3.9). It goes once the child is added, or once
 * the parent is gone.
 */

/** The longest decision draft kept across a reload: a title is a line. */
export const DECISION_DRAFT_MAX_CHARS = 2_000;

const drafts = draftsById({
  name: "decision-drafts",
  maxChars: DECISION_DRAFT_MAX_CHARS,
});

/** The parent Idea's decision draft, "" when there is none. */
export const useDecisionDraft = (ideaId: string): string => drafts.use(ideaId);

/** Keeps `text` as the parent Idea's decision draft; "" forgets it. */
export const setDecisionDraft = (ideaId: string, text: string): void =>
  drafts.set(ideaId, text);

/** Forgets the decision drafts of Ideas that have gone. */
export const forgetDecisionDraftsOfMissing = (present: ReadonlySet<string>): void =>
  drafts.forgetMissing(present);
