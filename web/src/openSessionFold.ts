/** Whether this Device keeps the Idea sheet's "Open a Session at {Stage}…" fold open (ticket 257, §3.9). */
import { deviceValue } from "./deviceStorage.ts";

/** Folded until the Owner opens it, then open for every Idea sheet on this Device. */
export const openSessionUnfolded = deviceValue<boolean>({
  name: "open-session-unfolded",
  version: 1,
  empty: false,
  read: (value) => (typeof value === "boolean" ? value : undefined),
  write: (value) => (value ? true : undefined),
});
