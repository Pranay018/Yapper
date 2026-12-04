"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playLand, playTick } from "@/lib/sound";

export const SPIN_STEPS = 16;

/** Delay before step i: fast at first, easing out toward the landing (~1.6s total). */
export function stepDelay(i: number, steps = SPIN_STEPS): number {
  const t = i / (steps - 1);
  return Math.round(40 + 220 * t ** 2.6);
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

interface SpinOptions {
  /** Called once with the final topic when the reel stops. */
  onLand: (topic: string) => void;
}

/**
 * Slot-machine style reel. The landing topic is decided *before* the
 * animation starts, so throttled timers can only delay the reel, never change
 * the outcome. A tick sound plays on each step, fading as the reel slows.
 */
export function useSpinReel({ onLand }: SpinOptions) {
  const [display, setDisplay] = useState<string | null>(null);
  const [tickKey, setTickKey] = useState(0);
  const timers = useRef<number[]>([]);
  const spinning = useRef(false);
  const onLandRef = useRef(onLand);
  useEffect(() => {
    onLandRef.current = onLand;
  }, [onLand]);

  const clear = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  useEffect(() => clear, []);

  const land = useCallback((target: string) => {
    clear();
    spinning.current = false;
    setDisplay(target);
    playLand();
    onLandRef.current(target);
  }, []);

  const spin = useCallback(
    (pool: readonly string[], target: string) => {
      if (spinning.current) return; // ignore rapid repeat clicks
      spinning.current = true;

      if (prefersReducedMotion() || document.visibilityState === "hidden" || pool.length < 2) {
        land(target);
        return;
      }

      let elapsed = 0;
      let previous = "";
      for (let i = 0; i < SPIN_STEPS; i++) {
        elapsed += stepDelay(i);
        const strength = 1 - (i / SPIN_STEPS) * 0.6;
        timers.current.push(
          window.setTimeout(() => {
            // Intermediate frames never repeat the last frame or reveal the target early.
            const candidates = pool.filter((t) => t !== previous && t !== target);
            const source = candidates.length > 0 ? candidates : pool;
            const next = source[Math.floor(Math.random() * source.length)];
            previous = next;
            setDisplay(next);
            setTickKey((k) => k + 1);
            playTick(strength);
          }, elapsed),
        );
      }
      timers.current.push(window.setTimeout(() => land(target), elapsed + 180));
    },
    [land],
  );

  const reset = useCallback(() => {
    clear();
    spinning.current = false;
    setDisplay(null);
  }, []);

  return { display, tickKey, spin, reset };
}
