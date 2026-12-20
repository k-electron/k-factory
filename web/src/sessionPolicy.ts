import type { SessionPolicy } from "../../src/shared/pipeline.ts";

/** What each Session policy is called on screen. */
export const SESSION_POLICY_LABELS: Record<SessionPolicy, string> = {
  fresh: "Fresh",
  continue: "Continue",
};

/** The default Stages that each answer one question in a clean window (ticket 896). */
const ONE_QUESTION = new Set(["Chart", "Wayfind", "Prototype", "Research", "Decide"]);
/** The default Stages that build, or sort work for a build, each in a clean window. */
const BUILDS = new Set(["Build", "Implement", "Diagnose", "Triage"]);

/**
 * Why a Move onto `stage` carries on the conversation or starts fresh, in one line of 44
 * characters at most under its Route (ticket 896), by Matt Pocock's phase boundaries: Grill, Spec and Tickets share one
 * conversation, Retro reviews the build it carries on, and a build or a Stage that answers one
 * question gets a clean window. `carriesOn` says whether there is a conversation to carry on;
 * past the Owner's context line (`compacts`) it says to compact first. A Stage of the Owner's own
 * gets the plain words of its policy.
 */
export function moveLine(
  stage: { name: string; policy: SessionPolicy },
  { carriesOn, compacts }: { carriesOn: boolean; compacts: boolean },
): string {
  if (stage.policy === "continue" && carriesOn) {
    if (compacts) return "Past your context line: compact first";
    return stage.name === "Retro"
      ? "Carries on: it reviews this build"
      : "Carries on: needs this conversation";
  }
  if (stage.policy === "continue") return "Fresh: nothing to carry on yet";
  if (BUILDS.has(stage.name)) return "Fresh: a clean window per build";
  if (ONE_QUESTION.has(stage.name)) return "Fresh: a clean window per question";
  return "Fresh: a clean window";
}
