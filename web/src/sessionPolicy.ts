import type { SessionPolicy } from "../../src/shared/pipeline.ts";

/** What each Session policy is called on screen. */
export const SESSION_POLICY_LABELS: Record<SessionPolicy, string> = {
  fresh: "Fresh",
  continue: "Continue",
};
