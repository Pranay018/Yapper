"use client";

import { useEffect, useRef } from "react";

const TICK_MS = 200;

/**
 * Drives the session timer while `running`. It only reports "now": the
 * reducer derives remaining time from a wall-clock deadline, so background-tab
 * throttling (timers slowed to ≥1s) can delay a repaint but never skew time.
 * Also re-syncs immediately when the tab becomes visible again.
 */
export function useSessionClock(running: boolean, onTick: (now: number) => void): void {
  const tickRef = useRef(onTick);
  useEffect(() => {
    tickRef.current = onTick;
  }, [onTick]);

  useEffect(() => {
    if (!running) return;
    const tick = () => tickRef.current(Date.now());
    const id = window.setInterval(tick, TICK_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [running]);
}
