import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ClipboardPaste,
  CornerDownLeft,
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

const KEY = {
  escape: { name: "Escape", label: "Esc", data: "\x1b" },
  tab: { name: "Tab", label: "Tab", data: "\t" },
  shiftTab: { name: "Shift-Tab", label: "⇧Tab", data: "\x1b[Z" },
  controlC: { name: "Control-C", label: "^C", data: "\x03" },
  left: { name: "Left", label: <ArrowLeft />, data: "\x1b[D" },
  up: { name: "Up", label: <ArrowUp />, data: "\x1b[A" },
  down: { name: "Down", label: <ArrowDown />, data: "\x1b[B" },
  right: { name: "Right", label: <ArrowRight />, data: "\x1b[C" },
  enter: { name: "Enter", label: <CornerDownLeft />, data: "\r" },
  // A line feed: Claude Code's new line in its input, where Enter sends a carriage return.
  newLine: { name: "New line", label: "⇧⏎", data: "\n" },
} satisfies Record<string, Key>;

/** With the keyboard down: everything a phone keyboard lacks. */
const EXTRA_KEYS: Key[] = [
  KEY.escape,
  KEY.tab,
  KEY.shiftTab,
  KEY.controlC,
  KEY.left,
  KEY.up,
  KEY.down,
  KEY.right,
  KEY.enter,
];

/** With the keyboard up: the few that fit one row above it. */
const TYPING_KEYS: Key[] = [
  KEY.escape,
  KEY.tab,
  KEY.newLine,
  KEY.enter,
  KEY.left,
  KEY.up,
  KEY.down,
  KEY.right,
];

/** Pressing a key must not take focus from the terminal, or the on-screen keyboard closes. */
const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();

const ROW = "flex shrink-0 gap-1 overflow-x-auto border-t bg-background p-1";
const KEY_CLASS = "min-w-9 flex-1";

function KeyButton({ keyDef, onKey }: { keyDef: Key; onKey: (data: string) => void }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-label={keyDef.name}
      className={KEY_CLASS}
      onPointerDown={keepFocus}
      onClick={() => onKey(keyDef.data)}
    >
      {keyDef.label}
    </Button>
  );
}

/** Whether the clipboard can be read here: WebKit and Chrome offer it only on a secure page. */
function canReadClipboard(): boolean {
  return typeof navigator.clipboard?.readText === "function";
}

/**
 * The row under the terminal while the keyboard is down: every key a phone keyboard lacks,
 * then, where it is offered, the Smart typing switch for the Session.
 */
export function ExtraKeys({
  onKey,
  smartTyping,
}: {
  onKey: (data: string) => void;
  smartTyping?: { on: boolean; set: (on: boolean) => void };
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> brings form styling; this only names the keys
    <div
      role="group"
      aria-label="Extra keys"
      className={`${ROW} pb-[calc(env(safe-area-inset-bottom)+0.25rem)]`}
    >
      {EXTRA_KEYS.map((key) => (
        <KeyButton key={key.name} keyDef={key} onKey={onKey} />
      ))}
      {smartTyping ? (
        <Toggle
          variant="outline"
          size="sm"
          aria-label="Smart typing"
          pressed={smartTyping.on}
          className={`${KEY_CLASS} data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground`}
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
}: {
  onKey: (data: string) => void;
  onPaste: (text: string) => void;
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
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> brings form styling; this only names the keys
    <div role="group" aria-label="Typing keys" className={ROW}>
      {TYPING_KEYS.map((key) => (
        <KeyButton key={key.name} keyDef={key} onKey={onKey} />
      ))}
      {canReadClipboard() ? (
        <Button
          variant="secondary"
          size="sm"
          aria-label="Paste"
          className={KEY_CLASS}
          onPointerDown={keepFocus}
          onClick={() => void paste()}
        >
          <ClipboardPaste />
        </Button>
      ) : null}
    </div>
  );
}
