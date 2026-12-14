import { deviceValue } from "./deviceStorage.ts";
import { isSettingsTab, type SettingsTab } from "./route.ts";

/**
 * Which of Settings' two tabs opens (ticket 359, Storyboards 16 and 17): the one the Owner last
 * picked on this Device, kept in browser storage (design language 3.9), or Pipeline before any.
 * An address that names a tab opens that one over this.
 */
const pickedTab = deviceValue<SettingsTab | null>({
  name: "settings-tab",
  version: 1,
  empty: null,
  read: (value) => (isSettingsTab(value) ? value : undefined),
  write: (value) => value ?? undefined,
});

/** The tab Settings opens on when its address names none. */
export function settingsTabToOpen(): SettingsTab {
  return pickedTab.get() ?? "pipeline";
}

/** Keeps the tab the Owner picked, for the next time Settings opens. */
export function rememberSettingsTab(tab: SettingsTab): void {
  pickedTab.set(tab);
}
