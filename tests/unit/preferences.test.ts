import { describe, expect, it } from "vitest";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  parsePreferences,
  readStoredRaw,
  writePreferences,
} from "@/lib/preferences";

describe("default settings", () => {
  it("are sensible and frozen", () => {
    expect(DEFAULT_PREFERENCES).toEqual({
      speakingMinutes: 2,
      researchMinutes: 10,
      soundEnabled: true,
      mode: "quick-fire",
      categoryId: "general",
    });
    expect(Object.isFrozen(DEFAULT_PREFERENCES)).toBe(true);
  });
});

describe("parsePreferences", () => {
  it.each([null, undefined, "", "not json", "[]", "42", '"str"', "null"])(
    "falls back to defaults for %j",
    (raw) => {
      expect(parsePreferences(raw)).toEqual(DEFAULT_PREFERENCES);
    },
  );

  it("reads a valid stored value", () => {
    const stored = {
      speakingMinutes: 5,
      researchMinutes: 20,
      soundEnabled: false,
      mode: "deep-research",
      categoryId: "science",
    };
    expect(parsePreferences(JSON.stringify(stored))).toEqual(stored);
  });

  it("repairs bad fields one by one, keeping the good ones", () => {
    const parsed = parsePreferences(
      JSON.stringify({
        speakingMinutes: 4, // not an offered option
        researchMinutes: "10", // wrong type
        soundEnabled: "yes",
        mode: "freestyle",
        categoryId: "   ",
      }),
    );
    expect(parsed).toEqual(DEFAULT_PREFERENCES);

    const partial = parsePreferences(JSON.stringify({ speakingMinutes: 3, mode: "nope" }));
    expect(partial.speakingMinutes).toBe(3);
    expect(partial.mode).toBe("quick-fire");
  });

  it("returns a fresh object (callers can't mutate defaults)", () => {
    const a = parsePreferences(null);
    a.speakingMinutes = 5;
    expect(DEFAULT_PREFERENCES.speakingMinutes).toBe(2);
  });
});

describe("storage read/write", () => {
  const memory = () => {
    const map = new Map<string, string>();
    return {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      map,
    };
  };

  it("round-trips through storage under a versioned key", () => {
    const store = memory();
    const prefs = { ...DEFAULT_PREFERENCES, speakingMinutes: 5 as const };
    expect(writePreferences(prefs, store)).toBe(true);
    expect(store.map.has(PREFERENCES_KEY)).toBe(true);
    expect(parsePreferences(readStoredRaw(store))).toEqual(prefs);
  });

  it("uses window.localStorage by default", () => {
    writePreferences({ ...DEFAULT_PREFERENCES, researchMinutes: 30 });
    expect(JSON.parse(window.localStorage.getItem(PREFERENCES_KEY)!).researchMinutes).toBe(30);
    expect(parsePreferences(readStoredRaw()).researchMinutes).toBe(30);
  });

  it("never throws when storage is blocked or full", () => {
    const broken = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(readStoredRaw(broken)).toBeNull();
    expect(writePreferences(DEFAULT_PREFERENCES, broken)).toBe(false);
    expect(writePreferences(DEFAULT_PREFERENCES, null)).toBe(false);
  });
});
