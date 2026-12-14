import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  APPEARANCE_LABELS,
  type Appearance,
  chooseAppearance,
  isAppearance,
  storedAppearance,
} from "../appearance";
import { SettingsSection } from "./SettingsSection";

/** The Owner's Appearance on this Device (ticket 124): kept here only, never sent to the Host. */
export function AppearanceSection({ step }: { step: number }) {
  const [choice, setChoice] = useState(storedAppearance);
  const choose = (value: string) => {
    // Pressing the chosen item again would clear a single toggle group; a choice always stands.
    if (!isAppearance(value)) return;
    // The control's own state changes in the cross-fade's frame, so it fades with the page.
    chooseAppearance(value, () => setChoice(value));
  };
  return (
    <SettingsSection
      id="appearance"
      step={step}
      title="Appearance"
      description="On this Device only."
    >
      <ToggleGroup
        type="single"
        variant="outline"
        aria-label="Appearance"
        value={choice}
        onValueChange={choose}
        className="w-full"
      >
        {(Object.entries(APPEARANCE_LABELS) as [Appearance, string][]).map(
          ([value, label]) => (
            <ToggleGroupItem key={value} value={value} className="min-h-11 flex-1">
              {label}
            </ToggleGroupItem>
          ),
        )}
      </ToggleGroup>
    </SettingsSection>
  );
}
