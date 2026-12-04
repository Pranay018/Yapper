import { describe, expect, it } from "vitest";
import {
  elapsedFraction,
  initialSessionState,
  isPaused,
  isRunning,
  remainingSeconds,
  sessionReducer,
  speechStage,
  type SessionAction,
  type SessionState,
} from "@/lib/session";

const MIN = 60_000;
const T0 = 1_000_000;

const run = (actions: SessionAction[], from: SessionState = initialSessionState) =>
  actions.reduce(sessionReducer, from);

const ready = run([{ type: "SPIN_START" }, { type: "SPIN_END", topic: "Bridges" }]);
const startQuickFire = (now = T0): SessionAction => ({
  type: "START",
  mode: "quick-fire",
  speakingMs: 2 * MIN,
  researchMs: 10 * MIN,
  now,
});
const startResearch = (now = T0): SessionAction => ({ ...startQuickFire(now), mode: "deep-research" } as SessionAction);

describe("spin flow", () => {
  it("idle → spinning → ready with the landed topic", () => {
    const spinning = sessionReducer(initialSessionState, { type: "SPIN_START" });
    expect(spinning.phase).toBe("spinning");
    const landed = sessionReducer(spinning, { type: "SPIN_END", topic: "Bridges" });
    expect(landed).toMatchObject({ phase: "ready", topic: "Bridges" });
  });

  it("ignores a second SPIN_START while already spinning (rapid clicks)", () => {
    const spinning = sessionReducer(initialSessionState, { type: "SPIN_START" });
    expect(sessionReducer(spinning, { type: "SPIN_START" })).toBe(spinning);
  });

  it("ignores SPIN_END when not spinning", () => {
    expect(sessionReducer(ready, { type: "SPIN_END", topic: "Other" })).toBe(ready);
  });

  it("cannot spin during an active session", () => {
    const speaking = sessionReducer(ready, startQuickFire());
    expect(sessionReducer(speaking, { type: "SPIN_START" })).toBe(speaking);
  });

  it("CLEAR forgets the topic when idle/ready but not mid-session", () => {
    expect(sessionReducer(ready, { type: "CLEAR" })).toEqual(initialSessionState);
    const speaking = sessionReducer(ready, startQuickFire());
    expect(sessionReducer(speaking, { type: "CLEAR" })).toBe(speaking);
  });
});

describe("speaking timer", () => {
  it("cannot start without a landed topic", () => {
    expect(sessionReducer(initialSessionState, startQuickFire())).toBe(initialSessionState);
  });

  it("starts with the full duration and a deadline", () => {
    const s = sessionReducer(ready, startQuickFire());
    expect(s).toMatchObject({ phase: "speaking", durationMs: 2 * MIN, remainingMs: 2 * MIN, endsAt: T0 + 2 * MIN });
    expect(isRunning(s)).toBe(true);
    expect(remainingSeconds(s)).toBe(120);
  });

  it("ignores a second START (double click)", () => {
    const s = sessionReducer(ready, startQuickFire());
    expect(sessionReducer(s, startQuickFire(T0 + 500))).toBe(s);
  });

  it("counts down from the wall clock, not the number of ticks", () => {
    let s = sessionReducer(ready, startQuickFire());
    // A throttled background tab might tick only once after 45s.
    s = sessionReducer(s, { type: "TICK", now: T0 + 45_000 });
    expect(remainingSeconds(s)).toBe(75);
  });

  it("rounds the display up so 0:00 only shows at the real end", () => {
    let s = sessionReducer(ready, startQuickFire());
    s = sessionReducer(s, { type: "TICK", now: T0 + 2 * MIN - 1 });
    expect(remainingSeconds(s)).toBe(1);
    expect(s.phase).toBe("speaking");
  });

  it("returns the same object when a tick changes nothing", () => {
    const s = sessionReducer(ready, startQuickFire());
    expect(sessionReducer(s, { type: "TICK", now: T0 })).toBe(s);
  });

  it("pauses, freezes time, and resumes with the remaining time", () => {
    let s = sessionReducer(ready, startQuickFire());
    s = sessionReducer(s, { type: "PAUSE", now: T0 + 30_000 });
    expect(isPaused(s)).toBe(true);
    expect(s.remainingMs).toBe(90_000);

    // Time passing while paused must not count.
    s = sessionReducer(s, { type: "TICK", now: T0 + 10 * MIN });
    expect(s.remainingMs).toBe(90_000);

    s = sessionReducer(s, { type: "RESUME", now: T0 + 10 * MIN });
    expect(s.endsAt).toBe(T0 + 10 * MIN + 90_000);
    s = sessionReducer(s, { type: "TICK", now: T0 + 10 * MIN + 30_000 });
    expect(remainingSeconds(s)).toBe(60);
  });

  it("ignores PAUSE when paused and RESUME when running", () => {
    const running = sessionReducer(ready, startQuickFire());
    expect(sessionReducer(running, { type: "RESUME", now: T0 + 1 })).toBe(running);
    const paused = sessionReducer(running, { type: "PAUSE", now: T0 + 1000 });
    expect(sessionReducer(paused, { type: "PAUSE", now: T0 + 2000 })).toBe(paused);
  });

  it("reset restores full time and leaves the timer paused", () => {
    let s = sessionReducer(ready, startQuickFire());
    s = sessionReducer(s, { type: "TICK", now: T0 + 50_000 });
    s = sessionReducer(s, { type: "RESET" });
    expect(s).toMatchObject({ phase: "speaking", remainingMs: 2 * MIN, endsAt: null });
    expect(isPaused(s)).toBe(true);
  });

  it("completes: speaking → done at 0:00", () => {
    let s = sessionReducer(ready, startQuickFire());
    s = sessionReducer(s, { type: "TICK", now: T0 + 2 * MIN + 250 });
    expect(s).toMatchObject({ phase: "done", remainingMs: 0, endsAt: null });
    expect(elapsedFraction(s)).toBe(1);
  });

  it("practice again restarts speaking on the same topic", () => {
    let s = run([startQuickFire(), { type: "TICK", now: T0 + 3 * MIN }], ready);
    s = sessionReducer(s, { type: "START_SPEAKING", speakingMs: MIN, now: T0 + 4 * MIN });
    expect(s).toMatchObject({ phase: "speaking", topic: "Bridges", durationMs: MIN });
  });

  it("END returns to ready, keeping the topic", () => {
    const s = run([startQuickFire(), { type: "END" }], ready);
    expect(s).toEqual({ ...initialSessionState, phase: "ready", topic: "Bridges" });
  });
});

describe("deep research flow", () => {
  it("starts the research timer with the research duration", () => {
    const s = sessionReducer(ready, startResearch());
    expect(s).toMatchObject({ phase: "researching", durationMs: 10 * MIN, endsAt: T0 + 10 * MIN });
  });

  it("research → researchDone when time runs out (never auto-starts speaking)", () => {
    let s = sessionReducer(ready, startResearch());
    s = sessionReducer(s, { type: "TICK", now: T0 + 10 * MIN });
    expect(s.phase).toBe("researchDone");
    expect(isRunning(s)).toBe(false);
    expect(sessionReducer(s, { type: "TICK", now: T0 + 20 * MIN })).toBe(s);
  });

  it("can finish research early", () => {
    const s = run([startResearch(), { type: "SKIP_RESEARCH" }], ready);
    expect(s.phase).toBe("researchDone");
  });

  it("SKIP_RESEARCH only applies while researching", () => {
    const speaking = sessionReducer(ready, startQuickFire());
    expect(sessionReducer(speaking, { type: "SKIP_RESEARCH" })).toBe(speaking);
  });

  it("transitions to speaking when the user is ready", () => {
    let s = run([startResearch(), { type: "SKIP_RESEARCH" }], ready);
    s = sessionReducer(s, { type: "START_SPEAKING", speakingMs: 3 * MIN, now: T0 + 5000 });
    expect(s).toMatchObject({ phase: "speaking", durationMs: 3 * MIN, endsAt: T0 + 5000 + 3 * MIN });
  });

  it("START_SPEAKING is ignored from a running research timer", () => {
    const s = sessionReducer(ready, startResearch());
    expect(sessionReducer(s, { type: "START_SPEAKING", speakingMs: MIN, now: T0 })).toBe(s);
  });

  it("research can be paused and resumed too", () => {
    let s = sessionReducer(ready, startResearch());
    s = sessionReducer(s, { type: "PAUSE", now: T0 + MIN });
    expect(isPaused(s)).toBe(true);
    s = sessionReducer(s, { type: "RESUME", now: T0 + 5 * MIN });
    expect(s.endsAt).toBe(T0 + 5 * MIN + 9 * MIN);
  });
});

describe("speech arc stages", () => {
  const at = (ms: number) => run([startQuickFire(), { type: "TICK", now: T0 + ms }], ready);

  it("is 0 outside speaking", () => {
    expect(speechStage(ready)).toBe(0);
    expect(speechStage(sessionReducer(ready, startResearch()))).toBe(0);
  });

  it("lights What? → So what? → Now what? at each third", () => {
    expect(speechStage(at(0))).toBe(1);
    expect(speechStage(at(39_000))).toBe(1);
    expect(speechStage(at(40_000))).toBe(2);
    expect(speechStage(at(80_000))).toBe(3);
    expect(speechStage(at(3 * MIN))).toBe(3); // done
  });

  it("elapsedFraction is clamped to 0–1", () => {
    expect(elapsedFraction(initialSessionState)).toBe(0);
    expect(elapsedFraction(at(60_000))).toBeCloseTo(0.5);
  });
});
