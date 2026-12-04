import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePreferences } from "@/hooks/usePreferences";
import { useSessionClock } from "@/hooks/useSessionClock";
import { SPIN_STEPS, stepDelay, useSpinReel } from "@/hooks/useSpinReel";
import { useWakeLock } from "@/hooks/useWakeLock";
import { DEFAULT_PREFERENCES, PREFERENCES_KEY } from "@/lib/preferences";

describe("usePreferences", () => {
  it("returns defaults when nothing is stored", () => {
    const { result } = renderHook(() => usePreferences());
    expect(result.current[0]).toEqual(DEFAULT_PREFERENCES);
  });

  it("loads saved preferences from localStorage", () => {
    window.localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, speakingMinutes: 5, mode: "deep-research" }),
    );
    const { result } = renderHook(() => usePreferences());
    expect(result.current[0].speakingMinutes).toBe(5);
    expect(result.current[0].mode).toBe("deep-research");
  });

  it("saves updates to localStorage and re-renders", () => {
    const { result } = renderHook(() => usePreferences());
    act(() => result.current[1]({ researchMinutes: 20, soundEnabled: false }));
    expect(result.current[0]).toMatchObject({ researchMinutes: 20, soundEnabled: false });
    const stored = JSON.parse(window.localStorage.getItem(PREFERENCES_KEY)!);
    expect(stored).toMatchObject({ researchMinutes: 20, soundEnabled: false, speakingMinutes: 2 });
  });

  it("keeps working in memory when storage writes fail", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    const { result } = renderHook(() => usePreferences());
    act(() => result.current[1]({ speakingMinutes: 3 }));
    expect(result.current[0].speakingMinutes).toBe(3);
    expect(spy).toHaveBeenCalled();
  });

  it("syncs changes made in another tab", () => {
    const { result } = renderHook(() => usePreferences());
    const next = JSON.stringify({ ...DEFAULT_PREFERENCES, categoryId: "science" });
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: PREFERENCES_KEY, newValue: next }));
    });
    expect(result.current[0].categoryId).toBe("science");
  });

  it("renders defaults on the server (hydration-safe), whatever is stored", () => {
    window.localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, speakingMinutes: 5 }),
    );
    function Probe() {
      const [prefs] = usePreferences();
      return <span>{prefs.speakingMinutes}</span>;
    }
    expect(renderToString(<Probe />)).toContain(">2<");
  });
});

describe("useSessionClock", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("ticks with the current time while running", () => {
    const onTick = vi.fn();
    renderHook(() => useSessionClock(true, onTick));
    vi.advanceTimersByTime(1000);
    expect(onTick).toHaveBeenCalledTimes(5);
    expect(onTick).toHaveBeenLastCalledWith(Date.now());
  });

  it("does not tick when not running", () => {
    const onTick = vi.fn();
    renderHook(() => useSessionClock(false, onTick));
    vi.advanceTimersByTime(5000);
    expect(onTick).not.toHaveBeenCalled();
  });

  it("stops ticking when paused and cleans up on unmount (no leaks)", () => {
    const onTick = vi.fn();
    const { rerender, unmount } = renderHook(({ running }) => useSessionClock(running, onTick), {
      initialProps: { running: true },
    });
    vi.advanceTimersByTime(400);
    rerender({ running: false });
    const calls = onTick.mock.calls.length;
    vi.advanceTimersByTime(2000);
    expect(onTick).toHaveBeenCalledTimes(calls);

    rerender({ running: true });
    unmount();
    vi.advanceTimersByTime(2000);
    expect(onTick).toHaveBeenCalledTimes(calls);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("re-syncs immediately when the tab becomes visible", () => {
    const onTick = vi.fn();
    renderHook(() => useSessionClock(true, onTick));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(onTick).toHaveBeenCalledTimes(1);
  });
});

describe("useSpinReel", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const pool = ["a", "b", "c", "d", "e"];
  const total = Array.from({ length: SPIN_STEPS }, (_, i) => stepDelay(i)).reduce((a, b) => a + b, 0) + 180;

  it("eases out: each step is no faster than the previous one", () => {
    for (let i = 1; i < SPIN_STEPS; i++) expect(stepDelay(i)).toBeGreaterThanOrEqual(stepDelay(i - 1));
    expect(total).toBeGreaterThan(1200);
    expect(total).toBeLessThan(2200);
  });

  it("cycles through topics, then lands exactly once on the chosen target", () => {
    const onLand = vi.fn();
    const { result } = renderHook(() => useSpinReel({ onLand }));
    act(() => result.current.spin(pool, "c"));

    act(() => vi.advanceTimersByTime(stepDelay(0)));
    expect(pool).toContain(result.current.display);
    expect(result.current.display).not.toBe("c"); // no early reveal
    expect(onLand).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(total));
    expect(onLand).toHaveBeenCalledTimes(1);
    expect(onLand).toHaveBeenCalledWith("c");
    expect(result.current.display).toBe("c");
  });

  it("ignores repeated spin calls while spinning", () => {
    const onLand = vi.fn();
    const { result } = renderHook(() => useSpinReel({ onLand }));
    act(() => {
      result.current.spin(pool, "a");
      result.current.spin(pool, "b");
      result.current.spin(pool, "d");
    });
    act(() => vi.advanceTimersByTime(total * 2));
    expect(onLand).toHaveBeenCalledTimes(1);
    expect(onLand).toHaveBeenCalledWith("a");
  });

  it("lands instantly when the user prefers reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    const onLand = vi.fn();
    const { result } = renderHook(() => useSpinReel({ onLand }));
    act(() => result.current.spin(pool, "e"));
    expect(onLand).toHaveBeenCalledWith("e");
  });

  it("clears pending timers on unmount", () => {
    const onLand = vi.fn();
    const { result, unmount } = renderHook(() => useSpinReel({ onLand }));
    act(() => result.current.spin(pool, "b"));
    unmount();
    vi.advanceTimersByTime(total * 2);
    expect(onLand).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("useWakeLock", () => {
  let held: { released: boolean; release: () => Promise<void> }[];
  let pending: (() => void)[];

  beforeEach(() => {
    held = [];
    pending = [];
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        // Resolves only when the test says so, to model an in-flight request.
        request: vi.fn(
          () =>
            new Promise((resolve) => {
              pending.push(() => {
                const lock = {
                  released: false,
                  release: vi.fn(async () => {
                    lock.released = true;
                  }),
                };
                held.push(lock);
                resolve(lock);
              });
            }),
        ),
      },
    });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "wakeLock");
  });

  const settle = async () => {
    await act(async () => {
      pending.splice(0).forEach((r) => r());
    });
  };

  it("acquires while active and releases when inactive", async () => {
    const { rerender } = renderHook(({ active }) => useWakeLock(active), {
      initialProps: { active: true },
    });
    await settle();
    expect(held).toHaveLength(1);
    rerender({ active: false });
    expect(held[0].released).toBe(true);
  });

  it("does not stack a second lock when visibility flips during a pending request", async () => {
    const { unmount } = renderHook(() => useWakeLock(true));
    // Request still in flight; the tab reports "visible" again.
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await settle();
    expect(navigator.wakeLock.request).toHaveBeenCalledTimes(1);
    unmount();
    expect(held.every((l) => l.released)).toBe(true);
  });
});
