import { draftsById } from "./drafts.ts";

/**
 * The Add Idea field's text before the Idea exists (ticket 185): a draft this Device keeps per
 * Workspace, so a reload doesn't lose it (ux principles 8 and 15). It goes once the Idea is
 * added, or once the Workspace is gone.
 */

/**
 * The longest Idea draft kept across a reload. A title is a line; this still holds a few
 * paragraphs pasted by mistake, and a longer one stays in the field for the page.
 */
export const IDEA_DRAFT_MAX_CHARS = 2_000;

const drafts = draftsById({ name: "idea-drafts", maxChars: IDEA_DRAFT_MAX_CHARS });

/** The Workspace's Idea draft, "" when there is none. */
export const useIdeaDraft = (workspaceId: string): string => drafts.use(workspaceId);

/** The Workspace's Idea draft now, outside a render. */
export const ideaDraft = (workspaceId: string): string => drafts.get(workspaceId);

/** Keeps `text` as the Workspace's Idea draft; "" forgets it. */
export const setIdeaDraft = (workspaceId: string, text: string): void =>
  drafts.set(workspaceId, text);

/** Forgets the Idea drafts of Workspaces that have gone. */
export const forgetIdeaDraftsOfMissing = (present: ReadonlySet<string>): void =>
  drafts.forgetMissing(present);
