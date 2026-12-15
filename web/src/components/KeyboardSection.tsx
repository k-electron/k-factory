import { useIsTouch } from "../hooks";
import { SHORTCUTS } from "../shortcuts";
import { SettingsSection } from "./SettingsSection";

/**
 * The keys a fine pointer's keyboard has for the frequent jobs (ticket 186, design language 3.6),
 * each beside its visible control and never taken while typing in a field or the terminal.
 * Listed only where they work: a coarse pointer has no keyboard to speak of.
 */
export function KeyboardSection({ step }: { step: number }) {
  const coarse = useIsTouch();
  if (coarse) return null;
  return (
    <SettingsSection
      id="keyboard"
      step={step}
      title="Keyboard"
      description="Single keys for the frequent jobs. They never act while you type in a field or the Terminal view."
    >
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2 text-sm">
        {SHORTCUTS.map(({ keys, does }) => (
          <div key={keys} className="contents">
            <dt>
              <kbd className="inline-flex min-w-7 justify-center rounded-md border bg-muted px-1.5 py-0.5 font-mono text-xs">
                {keys}
              </kbd>
            </dt>
            <dd className="text-muted-foreground">{does}</dd>
          </div>
        ))}
      </dl>
    </SettingsSection>
  );
}
