import { createContext, type ReactNode, useContext, useState } from "react";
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
import { api, type Idea } from "../api";

/**
 * Finishes an Idea by `finish`: at once when none of its Sessions runs, and otherwise once the
 * owner says whether its Sessions keep running (#84).
 */
export type ConfirmFinish = (idea: Idea, finish: () => Promise<unknown>) => Promise<void>;

const ConfirmFinishContext = createContext<ConfirmFinish>(async (_idea, finish) => {
  await finish();
});

/** How the Moves under a FinishConfirmation finish an Idea. */
export const useConfirmFinish = () => useContext(ConfirmFinishContext);

interface Asking {
  idea: Idea;
  finish: () => Promise<unknown>;
  running: number;
}

/**
 * Asks before an Idea with running Sessions is finished (#79): Finish leaves them running,
 * marked Finished; Stop its Sessions stops them too. Either way Continue can carry on the
 * Idea's conversation later, as for any stopped Session.
 */
export function FinishConfirmation({
  sessions,
  children,
}: {
  sessions: Session[];
  children: ReactNode;
}) {
  const [asking, setAsking] = useState<Asking>();
  const ofIdea = (idea: Idea) => sessions.filter((session) => session.ideaId === idea.id);

  const confirm: ConfirmFinish = async (idea, finish) => {
    const running = ofIdea(idea).filter((session) => session.state === "running").length;
    if (running === 0) {
      await finish();
      return;
    }
    setAsking({ idea, finish, running });
  };

  const finishAndStop = async ({ idea, finish }: Asking) => {
    await finish();
    for (const session of ofIdea(idea)) {
      if (session.state !== "stopped") await api.stopSession(session.id);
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
              <AlertDialogAction
                variant="outline"
                onClick={() => void finishAndStop(asking)}
              >
                Stop its Sessions
              </AlertDialogAction>
              <AlertDialogAction onClick={() => void asking.finish()}>
                Finish
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </ConfirmFinishContext.Provider>
  );
}
