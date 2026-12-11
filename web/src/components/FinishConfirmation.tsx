import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useState,
} from "react";
import {
  AlertDialog,
  AlertDialogAction,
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
import { Callout } from "./Callout";
import { useHostWait, WAITING_WORDS_ROOM, WaitingWords } from "./HostWait";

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
  };

  // The dialog stays open until the finish lands, and shows why when it doesn't.
  const answer = (stopSessions: boolean) => async (event: { preventDefault(): void }) => {
    event.preventDefault();
    if (!asking) return;
    setFailed(undefined);
    try {
      await asking.finish(stopSessions);
      setAsking(undefined);
    } catch (caught) {
      setFailed({ stopSessions, error: failureMessage(caught) });
    }
  };

  return (
    <ConfirmFinishContext.Provider value={confirm}>
      {children}
      <AlertDialog
        open={asking !== undefined}
        onOpenChange={(open) => !open && setAsking(undefined)}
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
                <WaitingAction variant="outline" onClick={answer(true)}>
                  Stop its Sessions
                </WaitingAction>
              </Callout>
              <Callout error={failed?.stopSessions === false ? failed.error : undefined}>
                <WaitingAction onClick={answer(false)}>Finish</WaitingAction>
              </Callout>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </ConfirmFinishContext.Provider>
  );
}

/** One of the dialog's answers, which Finishes and so waits for the Host (ticket 215). */
function WaitingAction({
  children,
  ...props
}: ComponentProps<typeof AlertDialogAction> & { children: string }) {
  const host = useHostWait();
  return (
    <AlertDialogAction
      {...props}
      className={WAITING_WORDS_ROOM}
      disabled={host.waits}
      aria-describedby={host.describedBy}
    >
      <WaitingWords waits={host.waits} lineId={host.lineId}>
        {children}
      </WaitingWords>
    </AlertDialogAction>
  );
}
