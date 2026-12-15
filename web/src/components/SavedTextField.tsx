import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "../action";
import {
  heldEdit,
  holdEdit,
  releaseEdit,
  type SavedText,
  saveText,
  useHeldEdit,
  useHeldFailure,
} from "../heldEdits";
import { Callout } from "./Callout";
import { useHostWait, WaitingAtLabel } from "./HostWait";

/**
 * A text field that saves on its own when it is left (design language 3.5). While it has focus
 * it keeps what is being typed; otherwise it shows what is held for it, or the saved value. While
 * the Host can't be reached it stays live for typing, but leaving it holds the text on this
 * Device rather than sending it to fail, and it is saved once the Host is back (tickets 215,
 * 226). A failed save keeps the text and says why at the field (3.10). Give the parts to an
 * Input or a Textarea; `SavedTextField` is the usual one.
 */
export function useSavedText({
  at,
  saved,
  trim = true,
  required = false,
  onLeftUnchanged,
}: {
  /** The saved text the field edits. */
  at: SavedText;
  /** Its value as the Host has it. */
  saved: string;
  /** Spaces at either end are dropped before it saves; not for prose or code. */
  trim?: boolean;
  /** An empty text isn't saved, and the field shows the last text again. */
  required?: boolean;
  /** Called when the field is left with nothing to save, so a field opened to edit can close. */
  onLeftUnchanged?: () => void;
}) {
  const held = useHeldEdit(at);
  const heldFailure = useHeldFailure(at);
  const [text, setText] = useState(held ?? saved);
  const typing = useRef(false);
  const saving = useAction();
  const host = useHostWait();
  // A new saved value shows, unless the Owner is typing or an edit is held over it; leaving
  // the field never undoes it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it follows the saved value only
  useEffect(() => {
    if (!typing.current && heldEdit(at) === undefined) setText(saved);
  }, [saved]);
  // What another tab on this Device held shows here too.
  useEffect(() => {
    if (!typing.current && held !== undefined) setText(held);
  }, [held]);
  const leave = () => {
    typing.current = false;
    const next = trim ? text.trim() : text;
    if (required && next === "") {
      setText(heldEdit(at) ?? saved);
      onLeftUnchanged?.();
      return;
    }
    if (next === saved) {
      releaseEdit(at);
      onLeftUnchanged?.();
    } else if (host.waits) holdEdit(at, next);
    else {
      releaseEdit(at);
      void saving.run(() => saveText(at, next));
    }
  };
  return {
    /** The props for the Input or Textarea. */
    field: {
      value: text,
      onChange: (event: { target: { value: string } }) => setText(event.target.value),
      onFocus: () => {
        typing.current = true;
      },
      onBlur: leave,
      "aria-describedby": host.describedBy,
    },
    /** Why the last save failed, for the field's Callout. */
    error: saving.error ?? heldFailure,
    /** Whether its save waits for the Host, and the id of the line that says so. */
    host,
  };
}

/**
 * A labelled text field that saves on its own (`useSavedText`), saying at the end of its label's
 * row that its save waits for the Host while it can't be reached (design language 3.3).
 */
export function SavedTextField({
  id,
  label,
  at,
  saved,
  kind = "line",
  required = false,
  placeholder,
  autoCapitalize,
  children,
  notes,
  onLeftUnchanged,
}: {
  id: string;
  label: ReactNode;
  at: SavedText;
  saved: string;
  /** A line, saved on Enter too; prose, such as notes; or code, such as a Prompt. */
  kind?: "line" | "prose" | "code";
  required?: boolean;
  placeholder?: string;
  autoCapitalize?: string;
  /** What the field is for, when its label doesn't say. */
  children?: ReactNode;
  /** What the Owner should know about its value now, as FieldDescriptions, under it. */
  notes?: ReactNode;
  /** Called when the field is left with nothing to save. */
  onLeftUnchanged?: () => void;
}) {
  const { field, error, host } = useSavedText({
    at,
    saved,
    trim: kind === "line",
    required,
    onLeftUnchanged,
  });
  const common = { ...field, id, placeholder, autoCapitalize };
  return (
    <Field className="relative">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <WaitingAtLabel waits={host.waits} lineId={host.lineId} />
      <Callout error={error}>
        {kind === "code" ? (
          // A Prompt is code: the Code style on a fine pointer, and the Textarea's 16 px on
          // touch so a phone doesn't zoom in. It grows with its text, so only the sheet scrolls
          // (ticket 265). It is a well, keeping its border, as a Prompt is in a Stage's editor
          // (Storyboard 16, ticket 356).
          <Textarea
            {...common}
            rows={4}
            className="bg-shade-inset font-mono pointer-fine:text-code dark:bg-shade-inset"
          />
        ) : kind === "prose" ? (
          <Textarea {...common} rows={3} />
        ) : (
          <Input
            {...common}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        )}
      </Callout>
      {children && <FieldDescription>{children}</FieldDescription>}
      {notes}
    </Field>
  );
}
