import { WandSparkles } from "lucide-react";
import { AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldTitle } from "@/components/ui/field";
import { useAction } from "../action";
import { api, type Workspace } from "../api";
import { openWithPromptTyped } from "../sessionView";
import { Callout } from "./Callout";
import { PageNotice } from "./PageNotice";

/** A thumb's target on a phone, a mouse's elsewhere (design language 1.4). */
const TARGET = "h-9 pointer-coarse:h-11";

/**
 * Set up (ticket 200): opens Skills setup's Workspace Session, or the one that runs, on its
 * terminal with `/setup-matt-pocock-skills` typed and left for the Owner to send.
 */
function useSetUp(workspace: Workspace) {
  const opening = useAction();
  const setUp = () =>
    void opening.run(async () => {
      const { sessionId } = await api.openSkillsSetup(workspace.id);
      openWithPromptTyped(sessionId);
    });
  return { setUp, opening };
}

/**
 * The offer to set up Matt's skills, while the Workspace has had neither setup nor Not now
 * (design language 3.2): a page notice at the lowest urgency, so any other notice of the page
 * outranks it. Not now is kept on the Host, so it goes on every Device; the settings sheet
 * keeps Set up.
 */
export function SkillsSetupNotice({
  workspace,
  outranked,
}: {
  workspace: Workspace;
  /** Another of the page's notices is showing. */
  outranked: boolean;
}) {
  const { setUp, opening } = useSetUp(workspace);
  const declining = useAction();
  return (
    <PageNotice
      about={workspace.skillsSetup === "offered" ? workspace : null}
      outranked={outranked}
      role="status"
      tone="neutral"
    >
      {() => (
        <>
          <WandSparkles />
          <AlertTitle className="line-clamp-none">
            Set up Matt's skills for this repo
          </AlertTitle>
          <AlertDescription>
            <p>
              The Stages' Prompts use them. Setup asks a few questions in the terminal,
              then writes the skills' config.
            </p>
            <div className="mt-1 flex gap-2">
              <Callout error={opening.error}>
                <Button
                  size="sm"
                  className={TARGET}
                  disabled={opening.busy}
                  onClick={setUp}
                >
                  Set up
                </Button>
              </Callout>
              <Callout error={declining.error}>
                <Button
                  size="sm"
                  variant="ghost"
                  className={TARGET}
                  disabled={declining.busy}
                  onClick={() =>
                    void declining.run(() => api.skillsSetupNotNow(workspace.id))
                  }
                >
                  Not now
                </Button>
              </Callout>
            </div>
          </AlertDescription>
        </>
      )}
    </PageNotice>
  );
}

/**
 * Skills setup's row in the Workspace settings sheet, while setup isn't done and the Host can
 * run it: after Not now, the one place it can still be started (principle 7).
 */
export function SkillsSetupRow({ workspace }: { workspace: Workspace }) {
  const { setUp, opening } = useSetUp(workspace);
  if (workspace.skillsSetup !== "offered" && workspace.skillsSetup !== "declined")
    return null;
  return (
    <Field orientation="horizontal" aria-labelledby="skills-setup-row">
      <FieldTitle id="skills-setup-row" className="flex-1">
        Matt's skills: not set up
      </FieldTitle>
      <Callout error={opening.error}>
        <Button size="sm" className={TARGET} disabled={opening.busy} onClick={setUp}>
          Set up
        </Button>
      </Callout>
    </Field>
  );
}
