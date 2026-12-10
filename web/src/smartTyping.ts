import { deviceValue, parsedJson, useDeviceValue } from "./deviceStorage.ts";
import { useIsPhone } from "./hooks.ts";

/**
 * Whether Smart typing (ADR 0008) is on for a Session: offered only on an iPhone in the phone
 * layout, and there a per-Session choice kept on this Device, in browser storage. A Session
 * with no stored choice is on, so only the Sessions it is off for are stored. Nothing about
 * it reaches the Host.
 */

/** The Sessions Smart typing is off for, by Session id. */
const sessionsOff = deviceValue<ReadonlySet<string>>({
  name: "smart-typing",
  version: 1,
  empty: new Set(),
  read: readIds,
  readUnversioned: (stored) => readIds(parsedJson(stored)),
  write: (value) => (value.size === 0 ? undefined : [...value]),
});

/** The Session ids in what is stored. */
function readIds(value: unknown): ReadonlySet<string> | undefined {
  if (!Array.isArray(value)) return undefined;
  return new Set(value.filter((id) => typeof id === "string"));
}

/** Whether the Session has Smart typing on, as chosen (on unless switched off). */
export function useSmartTypingChoice(sessionId: string): boolean {
  return useDeviceValue(sessionsOff, (off) => !off.has(sessionId));
}

/** Switches Smart typing on or off for a Session. */
export function setSmartTyping(sessionId: string, on: boolean): void {
  const off = sessionsOff.get();
  if (off.has(sessionId) === !on) return;
  const next = new Set(off);
  if (on) next.delete(sessionId);
  else next.add(sessionId);
  sessionsOff.set(next);
}

/** Forgets the choice of every Session not in `existing`, so ended Sessions don't pile up. */
export function forgetSmartTypingOfMissing(existing: ReadonlySet<string>): void {
  const off = sessionsOff.get();
  const kept = new Set([...off].filter((id) => existing.has(id)));
  if (kept.size !== off.size) sessionsOff.set(kept);
}

/** Smart typing is offered on an iPhone (iOS WebKit, whatever the browser), not an iPad or Android. */
function isIPhone(): boolean {
  return /iPhone/.test(navigator.userAgent);
}

/** Whether Smart typing is offered here at all: an iPhone, in the phone layout. */
export function useSmartTypingOffered(): boolean {
  const phone = useIsPhone();
  return phone && isIPhone();
}
