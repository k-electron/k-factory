import { SquareTerminal } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ATTENTION_ICONS, ATTENTION_WORDS } from "../attention";
import { HostContext } from "./HostNotice";

const WaitingIcon = ATTENTION_ICONS.waiting;

/**
 * Says, over the top of the Reading view, that the Session is Waiting (ticket 145): Claude
 * Code's question or permission prompt is a dialog in the terminal, so "Answer in terminal"
 * goes there. The view never switches by itself, so the page isn't pulled from under the Owner.
 *
 * It lies over the conversation rather than pushing it down, slides in as it arrives and fades
 * as it goes (design language 1.6 and 3.2).
 */
export function WaitingNotice({
  waiting,
  onAnswer,
}: {
  waiting: boolean;
  onAnswer: () => void;
}) {
  // Losing the Host outranks it (design language 3.2): it fades away and back once the Host
  // answers.
  const lost = useContext(HostContext).lost;
  return <Notice waiting={waiting && !lost} onAnswer={onAnswer} />;
}

function Notice({ waiting, onAnswer }: { waiting: boolean; onAnswer: () => void }) {
  const leaving = useLeaving(waiting);
  if (!waiting && !leaving.now) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 px-3 pt-2">
      <Alert
        ref={leaving.ref}
        role="status"
        data-state={waiting ? "open" : "closed"}
        inert={!waiting}
        // Like a Callout, it only fades as it goes (design language 3.10).
        className="pointer-events-auto mx-auto max-w-3xl border-status-attention [&>svg]:text-status-attention data-[state=closed]:animate-[motion-fade-out_var(--motion-close-duration)_var(--motion-close-easing)_forwards] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 data-[state=open]:duration-[var(--motion-open-duration)] data-[state=open]:ease-[var(--motion-open-easing)]"
      >
        <WaitingIcon />
        <AlertTitle>{ATTENTION_WORDS.waiting}</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center gap-2">
          Claude Code is asking something in the terminal.
          <Button size="sm" className="h-9 pointer-coarse:h-11" onClick={onAnswer}>
            <SquareTerminal /> Answer in terminal
          </Button>
        </AlertDescription>
      </Alert>
    </div>
  );
}

/**
 * Keeps the notice in the page while its exit animation runs once `shown` turns false, and
 * lets it go as soon as nothing runs (as under no animation at all).
 */
function useLeaving(shown: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [was, setWas] = useState(shown);
  const [now, setNow] = useState(false);
  if (shown !== was) {
    setWas(shown);
    setNow(!shown);
  }

  useEffect(() => {
    const element = ref.current;
    if (!now || !element) return;
    let gone = false;
    void Promise.allSettled(element.getAnimations().map((a) => a.finished)).then(() => {
      if (!gone) setNow(false);
    });
    return () => {
      gone = true;
    };
  }, [now]);

  return { ref, now };
}
