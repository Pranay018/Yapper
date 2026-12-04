import type { Mode } from "@/types";

/**
 * Practice session state machine. Pure and deterministic: every time-related
 * action carries `now` (ms), so the reducer never reads the clock itself.
 *
 *   idle ─SPIN_START→ spinning ─SPIN_END→ ready
 *   ready ─START(quick-fire)→ speaking ─(0:00)→ done
 *   ready ─START(research)→ researching ─(0:00 | SKIP_RESEARCH)→ researchDone
 *   researchDone ─START_SPEAKING→ speaking
 *   speaking|researching: PAUSE / RESUME / RESET
 *   any session ─END→ ready (same topic) · done ─START_SPEAKING→ speaking (again)
 */
export type Phase =
  | "idle"
  | "spinning"
  | "ready"
  | "researching"
  | "researchDone"
  | "speaking"
  | "done";

export interface SessionState {
  phase: Phase;
  topic: string | null;
  /** Full length of the current timed phase. */
  durationMs: number;
  /** Time left; authoritative while paused. */
  remainingMs: number;
  /** Wall-clock deadline while running; null when paused or not timing. */
  endsAt: number | null;
}

export type SessionAction =
  | { type: "SPIN_START" }
  | { type: "SPIN_END"; topic: string }
  | { type: "START"; mode: Mode; speakingMs: number; researchMs: number; now: number }
  | { type: "START_SPEAKING"; speakingMs: number; now: number }
  | { type: "SKIP_RESEARCH" }
  | { type: "PAUSE"; now: number }
  | { type: "RESUME"; now: number }
  | { type: "RESET" }
  | { type: "TICK"; now: number }
  | { type: "END" }
  | { type: "CLEAR" };

export const initialSessionState: SessionState = {
  phase: "idle",
  topic: null,
  durationMs: 0,
  remainingMs: 0,
  endsAt: null,
};

export const TIMED_PHASES: readonly Phase[] = ["researching", "speaking"];
export const SESSION_PHASES: readonly Phase[] = [
  "researching",
  "researchDone",
  "speaking",
  "done",
];

export const isTimedPhase = (phase: Phase) => TIMED_PHASES.includes(phase);
export const isSessionPhase = (phase: Phase) => SESSION_PHASES.includes(phase);
export const isRunning = (s: SessionState) => isTimedPhase(s.phase) && s.endsAt !== null;
export const isPaused = (s: SessionState) =>
  isTimedPhase(s.phase) && s.endsAt === null && s.remainingMs > 0;

function startTimer(state: SessionState, phase: Phase, durationMs: number, now: number): SessionState {
  return { ...state, phase, durationMs, remainingMs: durationMs, endsAt: now + durationMs };
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case "SPIN_START":
      if (state.phase !== "idle" && state.phase !== "ready" && state.phase !== "done") return state;
      return { ...initialSessionState, phase: "spinning", topic: state.topic };

    case "SPIN_END":
      if (state.phase !== "spinning") return state;
      return { ...initialSessionState, phase: "ready", topic: action.topic };

    case "START":
      if (state.phase !== "ready" || !state.topic) return state;
      return action.mode === "deep-research"
        ? startTimer(state, "researching", action.researchMs, action.now)
        : startTimer(state, "speaking", action.speakingMs, action.now);

    case "START_SPEAKING":
      if (state.phase !== "researchDone" && state.phase !== "done") return state;
      return startTimer(state, "speaking", action.speakingMs, action.now);

    case "SKIP_RESEARCH":
      if (state.phase !== "researching") return state;
      return { ...state, phase: "researchDone", remainingMs: 0, endsAt: null };

    case "PAUSE":
      if (!isRunning(state) || state.endsAt === null) return state;
      return { ...state, remainingMs: Math.max(0, state.endsAt - action.now), endsAt: null };

    case "RESUME":
      if (!isPaused(state)) return state;
      return { ...state, endsAt: action.now + state.remainingMs };

    case "RESET":
      if (!isTimedPhase(state.phase)) return state;
      // Back to full time, paused, so the speaker restarts deliberately.
      return { ...state, remainingMs: state.durationMs, endsAt: null };

    case "TICK": {
      if (!isRunning(state) || state.endsAt === null) return state;
      const remainingMs = Math.max(0, state.endsAt - action.now);
      if (remainingMs > 0) {
        return remainingMs === state.remainingMs ? state : { ...state, remainingMs };
      }
      return {
        ...state,
        phase: state.phase === "researching" ? "researchDone" : "done",
        remainingMs: 0,
        endsAt: null,
      };
    }

    case "END":
      if (!isSessionPhase(state.phase)) return state;
      return { ...initialSessionState, phase: "ready", topic: state.topic };

    case "CLEAR":
      if (state.phase === "spinning" || isSessionPhase(state.phase)) return state;
      return initialSessionState;

    default:
      return state;
  }
}

/** Seconds shown on the clock (ceil, so 0:00 only appears at the real end). */
export function remainingSeconds(state: SessionState): number {
  return Math.max(0, Math.ceil(state.remainingMs / 1000));
}

/** 0 → 1 fraction of the current timed phase that has elapsed. */
export function elapsedFraction(state: SessionState): number {
  if (state.phase === "done") return 1;
  if (!isTimedPhase(state.phase) || state.durationMs <= 0) return 0;
  return Math.min(1, Math.max(0, 1 - state.remainingMs / state.durationMs));
}

export const SPEECH_ARC = ["What?", "So what?", "Now what?"] as const;

/** How many speech-arc stages are "reached" (1–3) for the current speech. */
export function speechStage(state: SessionState): number {
  if (state.phase === "done") return SPEECH_ARC.length;
  if (state.phase !== "speaking") return 0;
  const f = elapsedFraction(state);
  return f >= 2 / 3 ? 3 : f >= 1 / 3 ? 2 : 1;
}
