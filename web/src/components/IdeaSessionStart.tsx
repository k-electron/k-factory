import { Play } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import type { Session } from "../../../src/shared/api.ts";
import {
  effectiveLaunchOptions,
  LAUNCH_OPTION_NAMES,
  type LaunchOptions,
} from "../../../src/shared/launch-options.ts";
import type { SessionPolicy } from "../../../src/shared/pipeline.ts";
import { useAction } from "../action";
import { type AppState, api, type Idea, type Workspace } from "../api";
import { useDeviceValue } from "../deviceStorage";
import { LAUNCH_OPTION_LABELS } from "../launchOptions";
import { openSessionUnfolded } from "../openSessionFold";
import { openWithPromptTyped } from "../sessionView";
import { Callout } from "./Callout";
import { ContextFill } from "./ContextMeter";
import { FoldTrigger } from "./FoldTrigger";
import { HostButton } from "./HostWait";
import { SessionPolicyField } from "./SessionPolicyField";

/**
 * The Session row of an Idea at a Stage with no Session yet (ticket 367, Storyboard 8 step 4):
 * its one next step, Start Session, the sheet's one default Button. It opens the Stage's first
 * Session, its Prompt typed in and unsent, and lands in it.
 */
export function FirstSessionRow({
  idea,
  workspace,
  stage,
  primary,
}: {
  idea: Idea;
  workspace: Workspace;
  stage: AppState["stages"][number];
  /** Whether Start Session is the sheet's default: not while a change GitHub overruled leads. */
  primary: boolean;
}) {
  const opening = useAction();
  const launch = effectiveLaunchOptions(stage.launch, workspace.overrides[stage.id]);
  const start = () =>
    void opening.run(async () => {
      const { sessionId } = await api.openSession(idea.id, { policy: "fresh" });
      openWithPromptTyped(sessionId, idea.id);
    });
  return (
    <section aria-label="Session" className="grid gap-2 rounded-[10px] bg-shade-band p-3">
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <Badge variant="outline">No Session yet</Badge>
        <span className="min-w-0 max-w-full truncate">
          Session at {stage.name} · {launch.model}
        </span>
      </p>
      <Callout error={opening.error} className="justify-self-end">
        <HostButton
          variant={primary ? "default" : "outline"}
          className="pointer-coarse:h-11"
          busy={opening.busy}
          disabled={workspace.missing}
          onClick={start}
        >
          <Play /> Start Session
        </HostButton>
      </Callout>
    </section>
  );
}

/** Opening a Session by hand at the Idea's Stage, with a chosen Session policy, folded away. */
export function OpenSession({
  idea,
  workspace,
  stage,
  last,
}: {
  idea: Idea;
  workspace: Workspace;
  stage: AppState["stages"][number];
  last: Session | undefined;
}) {
  const [policy, setPolicy] = useState<SessionPolicy>(last ? stage.policy : "fresh");
  const opening = useAction();
  const launch = effectiveLaunchOptions(stage.launch, workspace.overrides[stage.id]);
  // Opening by hand is the rare job, so it folds away; this Device keeps it open once opened
  // (ticket 257, design language 3.9).
  const open = useDeviceValue(openSessionUnfolded, (unfolded) => unfolded);

  const start = () =>
    void opening.run(async () => {
      const { sessionId } = await api.openSession(idea.id, { policy });
      openWithPromptTyped(sessionId);
    });

  const continuesRunning = policy === "continue" && last?.state === "running";

  return (
    <section aria-label="Open a Session">
      {/* The way to the latest Session is its row, at the top of the sheet (ticket 454). */}
      <Collapsible open={open} onOpenChange={(next) => openSessionUnfolded.set(next)}>
        <FoldTrigger>
          <span className="font-medium">Open a Session at {stage.name}…</span>
        </FoldTrigger>
        <CollapsibleContent className="grid gap-4 pt-2 pb-1 pl-6">
          <SessionPolicyField
            value={policy}
            onChange={setPolicy}
            canContinue={last !== undefined}
            lines={{
              fresh: "Starts a new Claude conversation.",
              continue:
                last?.state === "running"
                  ? "Carries on in the running Session."
                  : "Carries on the Idea's last conversation in a new Session.",
            }}
          >
            The {stage.name} Prompt is typed into Claude Code's input for you to edit and
            send.
            {last?.state === "running" ? (
              <ContextFill reading={last.context} className="mt-1 flex" />
            ) : null}
          </SessionPolicyField>
          {continuesRunning ? null : <LaunchSummary launch={launch} />}
          {/* Outline: the sheet keeps one default Button, its Session's or its first Route
              (design language 3.4, ticket 257). */}
          <Callout error={opening.error}>
            <HostButton
              variant="outline"
              onClick={start}
              busy={opening.busy}
              disabled={workspace.missing}
            >
              <Play /> {continuesRunning ? "Type into Session" : "Start Session"}
            </HostButton>
          </Callout>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}

/** The Launch options a new Session gets: the Stage's, with the Workspace's Overrides. */
function LaunchSummary({ launch }: { launch: LaunchOptions }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Launch options">
      {LAUNCH_OPTION_NAMES.map((name) => (
        <li key={name}>
          <Badge variant="outline">
            {LAUNCH_OPTION_LABELS[name]}: {launch[name]}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
