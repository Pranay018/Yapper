import {
  MODES,
  RESEARCH_MINUTES,
  SPEAKING_MINUTES,
  type Mode,
  type Preferences,
  type ResearchMinutes,
  type SpeakingMinutes,
} from "@/types";

export const PREFERENCES_KEY = "yapper:preferences:v1";

export const DEFAULT_PREFERENCES: Readonly<Preferences> = Object.freeze({
  speakingMinutes: 2,
  researchMinutes: 10,
  soundEnabled: true,
  mode: "quick-fire",
  categoryId: "general",
});

function pick<T>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/**
 * Parse stored preferences. Anything missing, malformed or out of range falls
 * back to its default, field by field, so one bad value never resets the rest.
 */
export function parsePreferences(raw: string | null | undefined): Preferences {
  const d = DEFAULT_PREFERENCES;
  if (!raw) return { ...d };
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return { ...d };
  }
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return { ...d };
  const o = obj as Record<string, unknown>;
  return {
    speakingMinutes: pick<SpeakingMinutes>(SPEAKING_MINUTES, o.speakingMinutes, d.speakingMinutes),
    researchMinutes: pick<ResearchMinutes>(RESEARCH_MINUTES, o.researchMinutes, d.researchMinutes),
    soundEnabled: typeof o.soundEnabled === "boolean" ? o.soundEnabled : d.soundEnabled,
    mode: pick<Mode>(MODES, o.mode, d.mode),
    categoryId:
      typeof o.categoryId === "string" && o.categoryId.trim() ? o.categoryId : d.categoryId,
  };
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function getStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Access itself can throw (e.g. blocked third-party storage).
    return null;
  }
}

export function readStoredRaw(storage: StorageLike | null = getStorage()): string | null {
  try {
    return storage?.getItem(PREFERENCES_KEY) ?? null;
  } catch {
    return null;
  }
}

/** Returns false if the value could not be persisted (private mode, quota…). */
export function writePreferences(
  prefs: Preferences,
  storage: StorageLike | null = getStorage(),
): boolean {
  try {
    if (!storage) return false;
    storage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}
