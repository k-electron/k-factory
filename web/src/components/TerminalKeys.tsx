import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ClipboardPaste,
  CornerDownLeft,
  KeyboardOff,
  SpellCheck,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";

/** A key a phone keyboard lacks, and what it sends to the Session. */
interface Key {
  name: string;
  label: ReactNode;
  data: string;
}

const KEYS = {
  escape: { name: "Escape", label: "Esc", data: "\x1b" },
  tab: { name: "Tab", label: "Tab", data: "\t" },
  shiftTab: { name: "Shift-Tab", label: "⇧Tab", data: "\x1b[Z" },
  controlC: { name: "Control-C", label: "^C", data: "\x03" },
  left: { name: "Left arrow", label: <ArrowLeft />, data: "\x1b[D" },
  up: { name: "Up arrow", label: <ArrowUp />, data: "\x1b[A" },
  down: { name: "Down arrow", label: <ArrowDown />, data: "\x1b[B" },
  right: { name: "Right arrow", label: <ArrowRight />, data: "\x1b[C" },
  enter: { name: "Enter", label: <CornerDownLeft />, data: "\r" },
  // A line feed: Claude Code's new line in its input, where Enter sends a carriage return.
  newLine: { name: "New line", label: "⇧⏎", data: "\n" },
} satisfies Record<string, Key>;

/** With the keyboard down: everything a phone keyboard lacks. */
const EXTRA_KEYS: Key[] = [
  KEYS.escape,
  KEYS.tab,
  KEYS.shiftTab,
  KEYS.controlC,
  KEYS.left,
  KEYS.up,
  KEYS.down,
  KEYS.right,
  KEYS.enter,
];

/** With the keyboard up: the keys that fit one row above it, before Paste and Close keyboard. */
const TYPING_KEYS: Key[] = [
  KEYS.escape,
  KEYS.tab,
  KEYS.newLine,
  KEYS.enter,
  KEYS.left,
  KEYS.up,
  KEYS.down,
  KEYS.right,
];

/** Pressing a key must not take focus from the terminal, or the on-screen keyboard closes. */
const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();

/** A key row, the TUI view's foot on `shade-band` (ticket 351). */
const ROW = "flex shrink-0 gap-1 overflow-x-auto border-t bg-shade-band p-1";
// The keys share the row's width, so it fits a 390 px phone whole (ticket 262); 44 px tall on a
// coarse pointer.
const KEY_BUTTON_CLASS = "min-w-0 flex-1 px-0 pointer-coarse:h-11";

/** One key of a row: the press itself never takes focus from the terminal. */
function KeyButton({
  name,
  label,
  onPress,
}: {
  name: string;
  label: ReactNode;
  onPress: () => void;
}) {
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-label={name}
      className={KEY_BUTTON_CLASS}
      onPointerDown={keepFocus}
      onClick={onPress}
    >
      {label}
    </Button>
  );
}

/** Whether the clipboard can be read here: WebKit and Chrome offer it only on a secure page. */
function canReadClipboard(): boolean {
  return typeof navigator.clipboard?.readText === "function";
}

/**
 * The row under the terminal while the keyboard is down: every key a phone keyboard lacks,
 * then, where it is offered, the Smart typing switch for the Session. The view switch's band
 * sits under it, at the foot (ticket 262).
 */
export function ExtraKeys({
  onKey,
  smartTyping,
}: {
  onKey: (data: string) => void;
  smartTyping?: { on: boolean; set: (on: boolean) => void };
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: shadcn ButtonGroup joins its buttons into one bar, and these keys stay apart to be easy to hit; a <fieldset> brings form styling
    <div role="group" aria-label="Extra keys" className={ROW}>
      {EXTRA_KEYS.map((key) => (
        <KeyButton
          key={key.name}
          name={key.name}
          label={key.label}
          onPress={() => onKey(key.data)}
        />
      ))}
      {smartTyping ? (
        <Toggle
          variant="outline"
          size="sm"
          aria-label="Smart typing"
          pressed={smartTyping.on}
          className={`${KEY_BUTTON_CLASS} data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground`}
          onPointerDown={keepFocus}
          onPressedChange={smartTyping.set}
        >
          <SpellCheck />
        </Toggle>
      ) : null}
    </div>
  );
}

/**
 * The compact row just above the on-screen keyboard while it is up, in place of the extra
 * keys. Paste reads the clipboard inside the tap, as WebKit requires, and is left out where
 * the clipboard can't be read.
 */
export function TypingKeys({
  onKey,
  onPaste,
  onCloseKeyboard,
}: {
  onKey: (data: string) => void;
  onPaste: (text: string) => void;
  /** Lets go of the terminal's focus, so the on-screen keyboard goes down (ticket 731). */
  onCloseKeyboard: () => void;
}) {
  const paste = async () => {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      // Permission refused or the paste callout dismissed: nothing to paste.
      return;
    }
    if (text) onPaste(text);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: shadcn ButtonGroup joins its buttons into one bar, and these keys stay apart to be easy to hit; a <fieldset> brings form styling
    <div role="group" aria-label="Typing keys" className={ROW}>
      {TYPING_KEYS.map((key) => (
        <KeyButton
          key={key.name}
          name={key.name}
          label={key.label}
          onPress={() => onKey(key.data)}
        />
      ))}
      {canReadClipboard() ? (
        <KeyButton name="Paste" label={<ClipboardPaste />} onPress={() => void paste()} />
      ) : null}
      <KeyButton
        name="Close keyboard"
        label={<KeyboardOff />}
        onPress={onCloseKeyboard}
      />
    </div>
  );
}
