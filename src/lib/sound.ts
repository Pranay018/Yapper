/**
 * Tiny Web Audio synth: no audio files, nothing to download.
 * Every call is a safe no-op when audio is unavailable or sound is off.
 */

type Wave = OscillatorType;

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

export function isSoundEnabled(): boolean {
  return enabled;
}

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Call from inside a click/tap handler. Browsers (iOS Safari especially) only
 * allow audio to start in response to a user gesture.
 */
export function unlockAudio(): void {
  if (enabled) getContext();
}

function tone(
  audio: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  peak: number,
  wave: Wave = "sine",
): void {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

/**
 * True only when the audio clock is actually advancing. A freshly created
 * context can report "running" while `currentTime` is still frozen at 0 until
 * the output device wakes up (hundreds of ms, or more for Bluetooth/USB
 * headsets); a suspended/interrupted context is frozen too. Anything scheduled
 * on a frozen clock piles up and plays all at once later — e.g. the whole spin
 * reel bursting out *after* the topic has landed. Feedback sounds are only
 * useful in real time, so we drop them instead of queueing them.
 */
function clockIsLive(audio: AudioContext): boolean {
  return audio.state === "running" && audio.currentTime > 0;
}

function play(fn: (audio: AudioContext, t: number) => void): void {
  if (!enabled) return;
  const audio = getContext();
  if (!audio || !clockIsLive(audio)) return;
  try {
    fn(audio, audio.currentTime);
  } catch {
    /* never let sound break the app */
  }
}

/** Short wooden "tick" for each step of the spin. `strength` 0–1 fades it out. */
export function playTick(strength = 1): void {
  play((a, t) => {
    const s = Math.max(0.15, Math.min(1, strength));
    tone(a, 1480 + Math.random() * 120, t, 0.045, 0.09 * s, "triangle");
    tone(a, 740, t, 0.03, 0.05 * s, "sine");
  });
}

/** Bright two-note "found it" when the topic lands. */
export function playLand(): void {
  play((a, t) => {
    tone(a, 659.25, t, 0.32, 0.16); // E5
    tone(a, 987.77, t + 0.09, 0.5, 0.14); // B5
  });
}

/** Gentle cue when the research timer ends. */
export function playResearchDone(): void {
  play((a, t) => {
    [523.25, 659.25, 783.99].forEach((f, i) => tone(a, f, t + i * 0.11, 0.55, 0.13));
  });
}

/** Warm resolving chord when speaking time is up. */
export function playFinish(): void {
  play((a, t) => {
    [392.0, 493.88, 587.33, 783.99].forEach((f, i) =>
      tone(a, f, t + i * 0.1, 1.1, 0.12, i === 3 ? "sine" : "triangle"),
    );
  });
}

/** Soft click for start/pause/resume. */
export function playClick(): void {
  play((a, t) => tone(a, 880, t, 0.06, 0.07, "sine"));
}
