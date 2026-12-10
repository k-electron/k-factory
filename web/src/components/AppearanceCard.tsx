import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type Appearance, chooseAppearance, storedAppearance } from "../appearance";

const CHOICES: { value: Appearance; label: string }[] = [
  { value: "system", label: "Follow the phone" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** The Owner's Appearance on this Device (ticket 124): kept here only, never sent to the Host. */
export function AppearanceCard() {
  const [choice, setChoice] = useState(storedAppearance);
  const choose = (value: string) => {
    // Pressing the chosen item again would clear a single toggle group; a choice always stands.
    const picked = CHOICES.find((each) => each.value === value);
    if (!picked) return;
    chooseAppearance(picked.value);
    setChoice(picked.value);
  };
  return (
    <Card
      className="mx-auto mt-6 max-w-2xl gap-2 py-4"
      role="region"
      aria-labelledby="appearance"
    >
      <CardHeader className="px-4">
        <CardTitle id="appearance" role="heading" aria-level={2} className="text-sm">
          Appearance
        </CardTitle>
        <CardDescription>On this device only.</CardDescription>
      </CardHeader>
      <CardContent className="px-4">
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label="Appearance"
          value={choice}
          onValueChange={choose}
          className="w-full"
        >
          {CHOICES.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value} className="min-h-11 flex-1">
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardContent>
    </Card>
  );
}
