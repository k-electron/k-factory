import { useSyncExternalStore } from "react";

/**
 * A value this Device keeps in browser storage, so it outlives a reload and never reaches the
 * Host: what the Owner chose or typed here (design language 3.5 and 3.9). Only convenience
 * state that is this Device's own and can be lost goes here, never a secret. Where
 * storage is unavailable, the value still holds for the page; it just doesn't survive a reload.
 * Components that read it with `useDeviceValue` draw again whenever it changes.
 */
export interface DeviceValue<T> {
  /** The value now, outside a render. */
  get(): T;
  /** Keeps `next`, and tells every reader. */
  set(next: T): void;
  /** Calls `listener` whenever the value changes. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}

/** Every key the app keeps in browser storage starts with this, so none meets another site's. */
export const DEVICE_KEY_PREFIX = "k-factory.";

/**
 * The most characters one value may take in storage. Past it the value isn't kept: browser
 * storage is small (about 5 MB a site) and shared by every value, so none may crowd out the rest.
 */
export const DEVICE_VALUE_MAX_CHARS = 500_000;

/** How a Device value is named, read and written. */
export interface DeviceValueSpec<T> {
  /** Its name; the key is `k-factory.<name>`. */
  name: string;
  /** The version of its stored format, kept beside it. Raise it when the format changes. */
  version: number;
  /** The value when nothing usable is stored. */
  empty: T;
  /**
   * Reads a stored value of this version, undefined when it isn't one: what is stored may be
   * damaged, or not the app's at all.
   */
  read(value: unknown): T | undefined;
  /** Reads what was stored before values carried a version, so earlier choices carry over. */
  readUnversioned?(stored: string): T | undefined;
  /** What to store of `value`, as JSON; undefined removes the key. */
  write(value: T): unknown;
  /** The most characters it may take in storage; DEVICE_VALUE_MAX_CHARS unless given. */
  maxChars?: number;
}

/**
 * Keeps a value on this Device, under a `k-factory.` key, as `{"v": version, "value": …}`. A
 * value whose stored form is too long isn't kept, and what was kept before goes with it, so a
 * reload never brings back an older one; the page still holds it (design language 3.9).
 */
export function deviceValue<T>(spec: DeviceValueSpec<T>): DeviceValue<T> {
  const key = DEVICE_KEY_PREFIX + spec.name;
  const maxChars = spec.maxChars ?? DEVICE_VALUE_MAX_CHARS;
  let value = load();
  const listeners = new Set<() => void>();
  // Another tab on this Device changed it: read it afresh, so every page shows the same.
  window.addEventListener("storage", (event) => {
    if (event.key !== key && event.key !== null) return;
    value = load();
    for (const listener of listeners) listener();
  });

  function load(): T {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(key);
    } catch {
      // Storage unavailable: nothing is kept.
    }
    if (stored === null) return spec.empty;
    const parsed = parsedJson(stored);
    if (typeof parsed === "object" && parsed !== null && "v" in parsed) {
      if (parsed.v !== spec.version || !("value" in parsed)) return spec.empty;
      return spec.read(parsed.value) ?? spec.empty;
    }
    return spec.readUnversioned?.(stored) ?? spec.empty;
  }

  function store(next: T): void {
    const written = spec.write(next);
    const stored =
      written === undefined ? null : JSON.stringify({ v: spec.version, value: written });
    if (stored === null || stored.length > maxChars) localStorage.removeItem(key);
    else localStorage.setItem(key, stored);
  }

  return {
    get: () => value,
    set(next) {
      value = next;
      try {
        store(next);
      } catch {
        // Storage unavailable or full: the value just doesn't survive a reload, and an older
        // one mustn't come back in its place.
        try {
          localStorage.removeItem(key);
        } catch {}
      }
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The part `select` picks of a Device value, drawn again as it changes. */
export function useDeviceValue<T, S>(stored: DeviceValue<T>, select: (value: T) => S): S {
  return useSyncExternalStore(stored.subscribe, () => select(stored.get()));
}

/** `stored` as JSON, or undefined when it is missing or not JSON. */
export function parsedJson(stored: string | null): unknown {
  if (stored === null) return undefined;
  try {
    return JSON.parse(stored);
  } catch {
    return undefined;
  }
}
