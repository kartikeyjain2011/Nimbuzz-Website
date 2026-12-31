import { useSyncExternalStore } from "react";

/** Settings kept in this browser: read once, saved at every change, and the same everywhere on the page. */
export function savedSettings<T extends object>(key: string, defaults: T, read: (json: string | null) => T) {
  const listeners = new Set<() => void>();
  let current: T | null = null;

  const get = (): T => {
    if (current) return current;
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(key);
    } catch {}
    return (current = read(stored));
  };
  const save = (patch: Partial<T>) => {
    current = { ...get(), ...patch };
    try {
      localStorage.setItem(key, JSON.stringify(current));
    } catch {
      // private window or full storage: still applies until the page closes
    }
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  const useSettings = () => useSyncExternalStore(subscribe, get, () => defaults);
  return { get, save, useSettings };
}
