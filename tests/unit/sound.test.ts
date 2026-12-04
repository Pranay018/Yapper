import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Minimal fake AudioContext whose clock and state the test controls. */
class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  state: AudioContextState = "running";
  currentTime = 0;
  oscillators = 0;
  destination = {};
  constructor() {
    FakeAudioContext.instances.push(this);
  }
  resume = vi.fn(() => Promise.resolve());
  createOscillator() {
    this.oscillators++;
    const param = { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
    return { type: "sine", frequency: param, connect: (n: unknown) => n, start: () => {}, stop: () => {} };
  }
  createGain() {
    const gain = { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} } };
    return { ...gain, connect: (n: unknown) => n };
  }
}

async function loadSound() {
  vi.resetModules(); // fresh module-level AudioContext per test
  return import("@/lib/sound");
}

describe("sound", () => {
  beforeEach(() => {
    FakeAudioContext.instances = [];
    vi.stubGlobal("AudioContext", FakeAudioContext);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("drops spin sounds while the audio clock is frozen instead of queueing them", async () => {
    const { unlockAudio, playTick, playLand } = await loadSound();
    unlockAudio();
    const ctx = FakeAudioContext.instances[0];
    // "running" but the device hasn't started yet: currentTime stuck at 0.
    for (let i = 0; i < 16; i++) playTick();
    playLand();
    expect(ctx.oscillators).toBe(0);

    // Once the clock moves, sounds play normally.
    ctx.currentTime = 0.25;
    playTick();
    expect(ctx.oscillators).toBe(2);
  });

  it("drops sounds while the context is suspended", async () => {
    const { unlockAudio, playClick } = await loadSound();
    unlockAudio();
    const ctx = FakeAudioContext.instances[0];
    ctx.currentTime = 3;
    ctx.state = "suspended";
    playClick();
    expect(ctx.oscillators).toBe(0);
    expect(ctx.resume).toHaveBeenCalled();
  });

  it("is silent when sound is disabled", async () => {
    const { setSoundEnabled, unlockAudio, playLand } = await loadSound();
    setSoundEnabled(false);
    unlockAudio();
    playLand();
    expect(FakeAudioContext.instances).toHaveLength(0);
  });
});
