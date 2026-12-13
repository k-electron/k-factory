import { CircleCheck, WandSparkles } from "lucide-react";
import type { ReactNode } from "react";
import { AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldTitle } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import type { Session } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { api, type Workspace } from "../api";
import { answerPlace, answerWords } from "../attention";
import { navigate } from "../route";
import { openWorkspaceSessionTyped } from "../sessionView";
import { Callout } from "./Callout";
import { PageNotice } from "./PageNotice";

/** A thumb's target on a phone, a mouse's elsewhere (design language 1.4). */
const TARGET = "h-9 pointer-coarse:h-11";

/**
 * Skills setup's Workspace Session while it runs (ticket 355): setup is under way, so the offer
 * says so rather than asking again. Once it ends without writing its config, the offer asks again.
 */
export function runningSetup(
  workspace: Workspace,
  sessions: readonly Session[],
): Session | undefined {
  return sessions.find(
    (session) => session.workspaceId === workspace.id && session.state === "running",
  );
}

/**
 * Whether the offer is waiting for its answer on this board (ticket 355): it shows, asking, and
 * setup hasn't started. Its Set up is then the board's one default (design language 3.4).
 */
export function offerWaits(workspace: Workspace, sessions: readonly Session[]): boolean {
  return (
    workspace.skillsSetup === "offered" && runningSetup(workspace, sessions) === undefined
  );
}

/** Opens the running Skills setup Session, worded as Home and the Idea sheet word it. */
function OpenSetupSession({ session }: { session: Session }) {
  return (
    <Button
      size="sm"
      variant="outline"
      className={TARGET}
      onClick={() => navigate(answerPlace(session))}
    >
      {answerWords(session)}
    </Button>
  );
}

/**
 * Two faces of a notice's words in one grid cell, the hidden one kept for its size, see-through
 * and inert, so the notice keeps its height as its words change and nothing shifts (design
 * language 1.6 rule 3); the shown face fades in at `open`. The icon stays the Alert's own.
 */
function Faces({ showing, faces }: { showing: 0 | 1; faces: [ReactNode, ReactNode] }) {
  return (
    <div className="col-start-2 grid">
      {faces.map((face, at) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: two fixed faces, by place
          key={at}
          aria-hidden={at !== showing}
          inert={at !== showing}
          className={cn(
            "col-start-1 row-start-1 flex flex-col gap-0.5",
            at === showing
              ? "animate-in fade-in-0 duration-(--motion-open-duration) ease-(--motion-open-easing)"
              : "opacity-0",
          )}
        >
          {face}
        </div>
      ))}
    </div>
  );
}

/**
 * Set up (ticket 200): opens Skills setup's Workspace Session, or the one that runs, on its
 * terminal with `/setup-matt-pocock-skills` typed and left for the Owner to send.
 */
function useSetUp(workspace: Workspace) {
  const opening = useAction();
  const setUp = () =>
    void opening.run(async () => {
      const { sessionId } = await api.openSkillsSetup(workspace.id);
      openWorkspaceSessionTyped(sessionId, workspace.id);
    });
  return { setUp, opening };
}

/**
 * The offer to set up Matt's skills, while the Workspace has had neither setup nor Not now
 * (design language 3.2): a page notice at the lowest urgency, so any other notice of the page
 * outranks it. Not now is kept on the Host, so it goes on every Device; the settings sheet
 * keeps Set up. While Skills setup's Session runs, it says so with Open Session in place of Set
 * up and Not now (ticket 355), in the same box.
 */
export function SkillsSetupNotice({
  workspace,
  sessions,
  outranked,
}: {
  workspace: Workspace;
  sessions: readonly Session[];
  /** Another of the page's notices is showing. */
  outranked: boolean;
}) {
  const { setUp, opening } = useSetUp(workspace);
  const declining = useAction();
  const setupSession = runningSetup(workspace, sessions);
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
          <Faces
            showing={setupSession ? 1 : 0}
            faces={[
              <>
                <AlertTitle className="line-clamp-none">
                  Set up Matt's skills for this repo
                </AlertTitle>
                <AlertDescription>
                  <p>
                    The Stages' Prompts use them. Setup asks a few questions in the
                    terminal, then writes the skills' config.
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
              </>,
              <>
                <AlertTitle className="line-clamp-none">
                  Skills setup is running
                </AlertTitle>
                <AlertDescription>
                  <p>
                    Answer its questions in the terminal. Once it has written the skills'
                    config, Workspace settings says so.
                  </p>
                  <div className="mt-1 flex gap-2">
                    {setupSession ? <OpenSetupSession session={setupSession} /> : null}
                  </div>
                </AlertDescription>
              </>,
            ]}
          />
        </>
      )}
    </PageNotice>
  );
}

/**
 * Skills setup's row in the Workspace settings sheet. While setup isn't done and the Host can run
 * it, Set up, as an outline Button since the sheet has no default (Storyboard 15): after Not now,
 * the one place it can still be started (principle 7). While its Session runs, Open Session; once
 * done, a quiet line that says so where Set up was (ticket 355).
 */
export function SkillsSetupRow({
  workspace,
  sessions,
}: {
  workspace: Workspace;
  sessions: readonly Session[];
}) {
  const { setUp, opening } = useSetUp(workspace);
  if (workspace.skillsSetup === "unavailable") return null;
  if (workspace.skillsSetup === "done")
    return (
      <Row
        title="Matt's skills: set up"
        icon={<CircleCheck className="size-4" />}
        quiet
      />
    );
  const setupSession = runningSetup(workspace, sessions);
  if (setupSession)
    return (
      <Row title="Skills setup is running">
        <OpenSetupSession session={setupSession} />
      </Row>
    );
  return (
    <Row title="Matt's skills: not set up">
      <Callout error={opening.error}>
        <Button
          size="sm"
          variant="outline"
          className={TARGET}
          disabled={opening.busy}
          onClick={setUp}
        >
          Set up
        </Button>
      </Callout>
    </Row>
  );
}

/** One line of the sheet, named by its title, with its action or its icon. */
function Row({
  title,
  icon,
  quiet = false,
  children,
}: {
  title: string;
  icon?: ReactNode;
  quiet?: boolean;
  children?: ReactNode;
}) {
  return (
    <Field
      orientation="horizontal"
      aria-labelledby="skills-setup-row"
      className="min-h-11"
    >
      {icon ? <span className="text-muted-foreground">{icon}</span> : null}
      <FieldTitle
        id="skills-setup-row"
        className={quiet ? "flex-1 font-normal text-muted-foreground" : "flex-1"}
      >
        {title}
      </FieldTitle>
      {children}
    </Field>
  );
}
