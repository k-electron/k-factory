import { useSyncExternalStore } from "react";

/**
 * A value this Device keeps in browser storage under `key`, so it outlives a reload and never
 * reaches the Host: what the Owner chose or typed here (design language 3.5 and 3.9). Where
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

/**
 * Keeps a value under `key`. `decode` reads it from what is stored (null when nothing is, and
 * whatever was stored may be from an older version or not the app's at all); `encode` writes
 * it, null removing the key.
 */
export function deviceValue<T>(
  key: string,
  decode: (stored: string | null) => T,
  encode: (value: T) => string | null,
): DeviceValue<T> {
  let value = load();
  const listeners = new Set<() => void>();
  // Another tab on this Device changed it: read it afresh, so every page shows the same.
  window.addEventListener("storage", (event) => {
    if (event.key !== key && event.key !== null) return;
    value = load();
    for (const listener of listeners) listener();
  });

  function load(): T {
    try {
      return decode(localStorage.getItem(key));
    } catch {
      return decode(null);
    }
  }

  return {
    get: () => value,
    set(next) {
      value = next;
      try {
        const stored = encode(next);
        if (stored === null) localStorage.removeItem(key);
        else localStorage.setItem(key, stored);
      } catch {
        // Storage unavailable: the value just doesn't survive a reload.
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
