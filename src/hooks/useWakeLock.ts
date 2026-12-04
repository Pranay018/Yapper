"use client";

import { useEffect } from "react";

/** Keeps the screen awake while `active` (no-op where unsupported). */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;

    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;
    // One request at a time: a second one would overwrite `sentinel` and leak
    // the first lock, keeping the screen awake after the session ends.
    let requesting = false;

    const acquire = async () => {
      requesting = true;
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (cancelled) void lock.release().catch(() => {});
        else sentinel = lock;
      } catch {
        /* denied (battery saver, unfocused tab…): harmless */
      } finally {
        requesting = false;
      }
    };

    // Browsers drop the lock when the tab is hidden; re-acquire on return.
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        !requesting &&
        (!sentinel || sentinel.released)
      ) {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => {});
    };
  }, [active]);
}
