/**
 * Which Workspaces' boards show their empty Flows on a wide screen (ticket 500): the fold
 * starts folded, and this Device keeps the Workspaces where the Owner opened it (design language
 * 3.9), so a reload opens it again.
 */
import { workspaceFold } from "./workspaceFold.ts";

const fold = workspaceFold("empty-flows-open");

/** Whether the Workspace's empty Flows are open, drawn again as it changes. */
export const useEmptyFlowsOpen = fold.useOpen;
/** Opens or folds the Workspace's empty Flows. */
export const setEmptyFlowsOpen = fold.setOpen;
/** Forgets the Workspaces that have gone. */
export const forgetEmptyFlowsOpenOfMissing = fold.forgetMissing;
