import { SquareTerminal } from "lucide-react";
import { AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ATTENTION_ICONS, ATTENTION_WORDS } from "../attention";
import { PageNotice } from "./PageNotice";

const WaitingIcon = ATTENTION_ICONS.waiting;

/**
 * Says, over the top of the Chat view, that the Session is Waiting (ticket 145): Claude
 * Code's question or permission prompt is a dialog in its TUI, so "Answer in TUI" goes to the TUI
 * view. The view never switches by itself, so the page isn't pulled from under the Owner.
 *
 * A page notice that lies over the conversation rather than pushing it down (design language
 * 1.6 and 3.2); losing the Host outranks it.
 */
export function WaitingNotice({
  waiting,
  onAnswer,
}: {
  waiting: boolean;
  onAnswer: () => void;
}) {
  return (
    // It lies in the column over the top of the Session, above the floating view switch, which it
    // pushes down while it shows (ticket 814); with nothing to say the column has no room for it.
    <div className="px-3 pt-2 empty:hidden">
      <PageNotice
        about={waiting ? true : null}
        role="status"
        band={false}
        className="pointer-events-auto mx-auto max-w-3xl"
      >
        {() => (
          <>
            <WaitingIcon />
            <AlertTitle>{ATTENTION_WORDS.waiting}</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-2">
              Claude Code is asking something in the TUI.
              <Button size="sm" className="h-9 pointer-coarse:h-11" onClick={onAnswer}>
                <SquareTerminal /> Answer in TUI
              </Button>
            </AlertDescription>
          </>
        )}
      </PageNotice>
    </div>
  );
}
