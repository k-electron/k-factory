/** The labels that show an Idea's place on its Issue (ADR 0012). */

/** A label k-factory makes in a repo the first time it needs it. */
export interface Label {
  name: string;
  color: string;
  description: string;
}

export const STAGE_PREFIX = "stage:";

/** The `stage:<slug>` label for a Stage: its name in lower case, words joined by hyphens. */
export function stageLabel(stageName: string): Label {
  const slug = stageName
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return {
    name: `${STAGE_PREFIX}${slug || stageName.trim()}`,
    color: "c5def5",
    description: `An Idea at the ${stageName} Stage in k-factory`,
  };
}
