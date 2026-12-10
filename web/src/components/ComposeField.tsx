import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "../action";
import { api } from "../api";
import { setComposeDraft, useComposeDraft } from "../composeDraft";
import { Callout } from "./Callout";

/**
 * A Session's Compose field (ticket 144): a plain web text field under the Reading view, with
 * the phone's autocorrect, dictation and paste. Send pastes the message into the Session's
 * Claude Code and presses Enter, as typing it in the terminal would. Enter in the field is a
 * new line, so nothing goes before Send. The draft is kept on this Device until it is sent.
 */
export function ComposeField({
  sessionId,
  off,
  lineStarted,
  onSent,
}: {
  sessionId: string;
  /** Claude Code isn't running in the Session, so there is nothing to send to. */
  off: boolean;
  /** The Owner typed into the terminal since its last Enter: that line joins the message. */
  lineStarted: boolean;
  onSent: () => void;
}) {
  const id = useId();
  const draft = useComposeDraft(sessionId);
  const sending = useAction();

  const send = async () => {
    const text = draft;
    if (await sending.run(() => api.sendMessage(sessionId, text))) {
      setComposeDraft(sessionId, "");
      onSent();
    }
  };

  return (
    <form
      aria-label="Compose field"
      data-compose-field
      className="flex flex-col gap-1 border-t bg-background px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <div className="flex items-end gap-2">
        {/* Its place under the conversation says what it is; the label is for screen readers
            (design language 2.4). */}
        <Label htmlFor={id} className="sr-only">
          Message
        </Label>
        <Textarea
          id={id}
          rows={1}
          className="max-h-40 min-h-11 resize-none"
          placeholder="Message Claude Code"
          value={draft}
          disabled={off}
          // Kept as it is while it goes, so nothing typed meanwhile is cleared with it.
          readOnly={sending.busy}
          onChange={(event) => {
            setComposeDraft(sessionId, event.target.value);
            sending.clear();
          }}
        />
        <Callout error={sending.error}>
          <Button
            type="submit"
            className="min-h-11"
            disabled={off || sending.busy || draft.trim() === ""}
          >
            Send
          </Button>
        </Callout>
      </div>
      {lineStarted && !off ? (
        <p className="text-muted-foreground text-sm">
          What you typed in the terminal will join this message.
        </p>
      ) : null}
    </form>
  );
}
