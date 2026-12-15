import { useId, useRef } from "react";
import { flushSync } from "react-dom";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAction } from "../action";
import { api } from "../api";
import { setComposeDraft, useComposeDraft } from "../composeDraft";
import { glideThrough } from "../motion";
import { Callout } from "./Callout";
import { HostButton, useHostWait } from "./HostWait";

/**
 * A Session's Compose field (ticket 144): a plain web text field under the Reading view, with
 * the phone's autocorrect, dictation and paste. Send pastes the message into the Session's
 * Claude Code and presses Enter, as typing it in the terminal would. Enter in the field is a
 * new line, so nothing goes before Send. The draft is kept on this Device until it is sent.
 *
 * While the Session is Waiting, Send is off: Claude Code shows a dialog rather than its input,
 * and the paste and Enter could answer it unseen (spec 140 stories 25 and 26). The draft stays,
 * and the line under the field says to answer in the terminal first. Answer in terminal is then
 * the view's one default Button, so Send steps back (design language 3.4). It steps back too
 * while Claude Code isn't running, since the Exited or Stopped notice's Carry on is then the
 * page's default (ticket 427).
 *
 * While a Prompt k-factory typed waits unsent in Claude Code's input, the line says so: Send puts
 * the message under it, after a blank line (ticket 668).
 */
export function ComposeField({
  sessionId,
  off,
  waiting,
  lineStarted,
  promptTyped,
  onSent,
}: {
  sessionId: string;
  /** Claude Code isn't running in the Session, so there is nothing to send to. */
  off: boolean;
  /** The Session is Waiting: its question is answered in the terminal first. */
  waiting: boolean;
  /** The Owner typed into the terminal since its last Enter: that line joins the message. */
  lineStarted: boolean;
  /** A Prompt k-factory typed waits unsent in Claude Code's input: the message goes under it. */
  promptTyped: boolean;
  onSent: () => void;
}) {
  const id = useId();
  const draft = useComposeDraft(sessionId);
  const sending = useAction();
  // Sending waits for the Host while it can't be reached; what was typed stays (ticket 215).
  const host = useHostWait();
  const form = useRef<HTMLFormElement>(null);

  const send = async () => {
    if (waiting || host.waits) return;
    const text = draft;
    if (await sending.run(() => api.sendMessage(sessionId, text))) {
      // A message that wrapped grew the field: clearing it gives that height back by a glide,
      // the field and what rides on it sliding down together, so nothing jumps (ticket 428).
      glideThrough(ridingOn(form.current), () =>
        flushSync(() => setComposeDraft(sessionId, "")),
      );
      onSent();
    }
  };

  return (
    <form
      ref={form}
      aria-label="Compose field"
      data-compose-field
      // The view switch's band sits under it, at the foot, and takes the safe area (ticket 262).
      className="relative flex flex-col border-t bg-shade-band px-3 pt-2 pb-2"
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
          <HostButton
            type="submit"
            variant={waiting || off ? "outline" : "default"}
            className="min-h-11"
            lineBeside={host.lineId}
            busy={sending.busy}
            disabled={off || waiting || draft.trim() === ""}
          >
            Send
          </HostButton>
        </Callout>
      </div>
      {off ? null : host.waits ? (
        <FieldNote id={host.lineId}>Sending waits for the Host.</FieldNote>
      ) : waiting ? (
        <FieldNote>Answer Claude Code in the terminal first.</FieldNote>
      ) : promptTyped ? (
        <FieldNote>A Prompt waits; Send adds your words under it.</FieldNote>
      ) : lineStarted ? (
        <FieldNote>What you typed in the Terminal joins this message.</FieldNote>
      ) : null}
    </form>
  );
}

/**
 * The field's form and what rides on its top edge beside it, marked `data-rides-on-field` (Go to
 * latest), which move as it gives back its height.
 */
function ridingOn(form: HTMLFormElement | null): Element[] {
  if (!form) return [];
  return [form, ...(form.parentElement?.querySelectorAll("[data-rides-on-field]") ?? [])];
}

/** A field note's box: one line of text with its rule above, as tall wherever it is kept. */
const FIELD_NOTE_BOX = "border-t py-1 text-sm";

/**
 * A line about the field, laid over the conversation's foot just above it rather than pushing
 * the field up, so nothing shifts as it comes and goes (design language 1.6, rule 3). Its words
 * keep to one line on a 360 px phone, as tall as the room kept for it (ticket 639).
 */
function FieldNote({ id, children }: { id?: string; children: string }) {
  return (
    <p
      id={id}
      className={`absolute inset-x-0 bottom-full bg-background px-3 text-muted-foreground ${FIELD_NOTE_BOX} animate-in fade-in duration-(--motion-open-duration) ease-(--motion-open-easing)`}
    >
      {children}
    </p>
  );
}

/**
 * Room for a field note, kept where the conversation meets the field so the note never covers
 * what is there (ticket 234): as tall as the note, never drawn, and always there, so nothing
 * moves as the note comes and goes.
 */
export function FieldNoteRoom({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("invisible", FIELD_NOTE_BOX, className)}>
      {"\u00a0"}
    </div>
  );
}
