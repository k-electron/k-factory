import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "../action";
import { Callout } from "./Callout";
import { useHostWait, WaitingAtLabel } from "./HostWait";

/**
 * A text field that saves on its own when it is left, and a one-line one on Enter too (design
 * language 3.5). While it has focus it keeps what is being typed; otherwise it follows the saved
 * value. A failed save keeps the text and says why at the field. While the Host can't be
 * reached it stays live for typing, but leaving it holds the text rather than sending it, says
 * so at the end of its label's row, and saves it once the Host is back (ticket 215); until then
 * it keeps the held text over a newer saved value, as it does while being typed in.
 */
/**
 * A text field that saves on its own when it is left, waits for the Host to save, and says why
 * a save failed at the field, keeping what was typed (design language 3.5, ticket 215).
 */
export function SavedTextField({
  id,
  label,
  saved,
  save,
  multiline = false,
  children,
}: {
  id: string;
  label: ReactNode;
  saved: string;
  save: (text: string) => Promise<unknown>;
  multiline?: boolean;
  /** What the field is for, when its label doesn't say. */
  children?: ReactNode;
}) {
  const [text, setText] = useState(saved);
  const typing = useRef(false);
  // Text left while the Host was lost, to save once it is back.
  const held = useRef(false);
  const saving = useAction();
  const host = useHostWait();
  // A new saved value shows, unless the Owner is typing or text is held; leaving the field
  // never undoes it.
  useEffect(() => {
    if (!typing.current && !held.current) setText(saved);
  }, [saved]);
  const send = () => {
    held.current = false;
    const next = multiline ? text : text.trim();
    if (next !== saved) void saving.run(() => save(next));
  };
  const leave = () => {
    typing.current = false;
    if (host.waits) held.current = true;
    else send();
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: it acts as the Host comes back
  useEffect(() => {
    if (!host.waits && held.current && !typing.current) send();
  }, [host.waits]);
  const common = {
    id,
    value: text,
    "aria-describedby": host.describedBy,
    onFocus: () => {
      typing.current = true;
    },
    onBlur: leave,
  };
  return (
    <Field className="relative">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <WaitingAtLabel waits={host.waits} lineId={host.lineId} />
      <Callout error={saving.error}>
        {multiline ? (
          // A Prompt is code: the Code style on a fine pointer, and the Textarea's 16 px on
          // touch so a phone doesn't zoom in. It grows with its text, so only the sheet scrolls
          // (ticket 265).
          <Textarea
            {...common}
            rows={4}
            className="font-mono pointer-fine:text-code"
            onChange={(event) => setText(event.target.value)}
          />
        ) : (
          <Input
            {...common}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        )}
      </Callout>
      {children && <FieldDescription>{children}</FieldDescription>}
    </Field>
  );
}
