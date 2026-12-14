import { deviceValue } from "./deviceStorage.ts";

/**
 * How wide the Pipeline beside a Session is on a wide screen (ticket 72, Storyboard 2): what the
 * Owner last dragged it to on this Device, in CSS pixels, kept in browser storage so it outlives a
 * reload and never reaches the Host. With none yet, it is `PIPELINE_WIDTH_DEFAULT`.
 */

/** The Pipeline's width before the Owner sizes it (ticket 189 keeps it from the first frame). */
export const PIPELINE_WIDTH_DEFAULT = 320;

/**
 * The narrowest the Pipeline goes: the width it was designed at. Narrower, a chip's column
 * breaks an Idea's name inside its words.
 */
export const PIPELINE_WIDTH_MIN = PIPELINE_WIDTH_DEFAULT;

/** The widest the Pipeline goes, as a share of the page, so the terminal keeps the other half. */
export const PIPELINE_WIDTH_MAX = "50%";

/** A stored width the page can use: whole pixels, no narrower than the minimum. */
const isWidth = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= PIPELINE_WIDTH_MIN &&
  value <= 10_000;

export const pipelineWidth = deviceValue<number | null>({
  name: "pipeline-width",
  version: 1,
  empty: null,
  read: (value) => (isWidth(value) ? value : undefined),
  write: (value) => value ?? undefined,
});
