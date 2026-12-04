"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  parsePreferences,
  readStoredRaw,
  writePreferences,
} from "@/lib/preferences";
import type { Preferences } from "@/types";

/*
 * A tiny external store over localStorage.
 * - The server (and the hydration pass) always see DEFAULT_PREFERENCES, so the
 *   HTML matches and React never reports a hydration mismatch.
 * - The in-memory copy is the source of truth, so the app still works when
 *   storage is blocked (private mode, quota): changes just don't persist.
 * - Changes made in another tab are picked up via the `storage` event.
 */

let current: Preferences | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function onStorage(event: StorageEvent) {
  if (event.key !== PREFERENCES_KEY) return;
  current = parsePreferences(event.newValue);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): Preferences {
  if (current === null) current = parsePreferences(readStoredRaw());
  return current;
}

function getServerSnapshot(): Preferences {
  return DEFAULT_PREFERENCES;
}

export function updatePreferences(patch: Partial<Preferences>): void {
  const next = { ...getSnapshot(), ...patch };
  current = next;
  writePreferences(next);
  emit();
}

/** Test helper: forget the cached copy so the next read hits storage again. */
export function resetPreferencesStore(): void {
  current = null;
}

export function usePreferences(): [Preferences, (patch: Partial<Preferences>) => void] {
  const prefs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const update = useCallback((patch: Partial<Preferences>) => updatePreferences(patch), []);
  return [prefs, update];
}
