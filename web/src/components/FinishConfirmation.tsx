import { createContext, type ReactNode, useContext, useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Session } from "../../../src/shared/api.ts";
import { failureMessage } from "../action";
import type { AppState, Idea } from "../api";
import type { ConfirmFinish } from "../move";
import { useStepHere } from "../route";
import { Callout } from "./Callout";
import { HostDialogAction } from "./HostWait";

const ConfirmFinishContext = createContext<ConfirmFinish | undefined>(undefined);

/** How a Move under a FinishConfirmation finishes an Idea. */
export function useConfirmFinish(): ConfirmFinish {
  const confirm = useContext(ConfirmFinishContext);
  if (!confirm) throw new Error("Finishing an Idea needs a FinishConfirmation around it");
  return confirm;
}

interface Asking {
  idea: Idea;
  finish: (stopSessions: boolean) => Promise<unknown>;
  running: number;
}

/**
 * Asks before an Idea with running Sessions is finished (#84): Finish leaves its Sessions
 * open, marked Finished; Finish and close Sessions stops them, running or exited; Keep it at
 * {Stage} leaves the Idea where it is. Each Button says the whole of what it does (ticket 366,
 * design language 3.4). An Idea with none running finishes at once. Once a Finish lands,
 * `onFinished` shows where the Idea went (ticket 366, Storyboard 9).
 */
export function FinishConfirmation({
  sessions,
  stages,
  onFinished,
  children,
}: {
  sessions: Session[];
  stages: AppState["stages"];
  onFinished?: (idea: Idea) => void;
  children: ReactNode;
}) {
  const [asking, setAsking] = useState<Asking>();
  // The question is a step the phone's Back closes, onto the sheet or board under it (ticket 435).
  const step = useStepHere("finish");
  // Why the last answer failed, at the button that gave it.
  const [failed, setFailed] = useState<{ stopSessions: boolean; error: string }>();

  const confirm: ConfirmFinish = async (idea, finish) => {
    const running = sessions.filter(
      (session) => session.ideaId === idea.id && session.state === "running",
    ).length;
    if (running === 0) {
      await finish(false);
      onFinished?.(idea);
      return;
    }
    setFailed(undefined);
    setAsking({ idea, finish, running });
    step.show();
  };

  // The dialog stays open until the finish lands, and shows why when it doesn't.
  const answer = (stopSessions: boolean) => async (event: { preventDefault(): void }) => {
    event.preventDefault();
    if (!asking) return;
    setFailed(undefined);
    try {
      await asking.finish(stopSessions);
      step.leave();
      onFinished?.(asking.idea);
    } catch (caught) {
      setFailed({ stopSessions, error: failureMessage(caught) });
    }
  };

  // Where the Idea is, named in the question and on the Button that keeps it there.
  const at = stages.find((stage) => stage.id === asking?.idea.stageId)?.name;

  return (
    <ConfirmFinishContext.Provider value={confirm}>
      {children}
      <AlertDialog
        open={step.shown && asking !== undefined}
        onOpenChange={(open) => open || step.close()}
      >
        {asking ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Finish {asking.idea.title}?</AlertDialogTitle>
              <AlertDialogDescription>
                {asking.running === 1
                  ? `Its Session${at ? ` at ${at}` : ""} is still running. Leave it running, or stop it as the Idea finishes?`
                  : `${asking.running} of its Sessions are still running. Leave them running, or stop them as the Idea finishes?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{at ? `Keep it at ${at}` : "Keep it"}</AlertDialogCancel>
              <Callout error={failed?.stopSessions === true ? failed.error : undefined}>
                <HostDialogAction variant="outline" onClick={answer(true)}>
                  Finish and close Sessions
                </HostDialogAction>
              </Callout>
              <Callout error={failed?.stopSessions === false ? failed.error : undefined}>
                <HostDialogAction onClick={answer(false)}>Finish</HostDialogAction>
              </Callout>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </ConfirmFinishContext.Provider>
  );
}
