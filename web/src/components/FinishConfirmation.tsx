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
import type { Idea } from "../api";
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
 * open, marked Finished; Stop its Sessions stops them, running or exited. Either way
 * Continue can carry on the Idea's conversation later. An Idea with none running finishes
 * at once.
 */
export function FinishConfirmation({
  sessions,
  children,
}: {
  sessions: Session[];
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
    } catch (caught) {
      setFailed({ stopSessions, error: failureMessage(caught) });
    }
  };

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
                  ? "Its Session is still running. Finish leaves it running, marked Finished, until you stop it."
                  : `${asking.running} of its Sessions are still running. Finish leaves them running, marked Finished, until you stop them.`}{" "}
                Either way, Continue can carry on the conversation later.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <Callout error={failed?.stopSessions === true ? failed.error : undefined}>
                <HostDialogAction variant="outline" onClick={answer(true)}>
                  Stop its Sessions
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
