"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { DurationToggle } from "@/components/DurationToggle";
import { CategorySelector } from "@/components/practice/CategorySelector";
import { MODE_INFO, ModeSelector } from "@/components/practice/ModeSelector";
import { PracticeControls } from "@/components/practice/PracticeControls";
import { useReportSessionActive } from "@/components/practice/SessionActivity";
import { SessionOverlay } from "@/components/practice/SessionOverlay";
import { TopicCard, type TopicCardState } from "@/components/practice/TopicCard";
import { usePreferences } from "@/hooks/usePreferences";
import { useSessionClock } from "@/hooks/useSessionClock";
import { useSpinReel } from "@/hooks/useSpinReel";
import { useWakeLock } from "@/hooks/useWakeLock";
import { formatMinutes } from "@/lib/format";
import {
  initialSessionState,
  isRunning,
  isSessionPhase,
  isTimedPhase,
  sessionReducer,
  type Phase,
} from "@/lib/session";
import {
  playClick,
  playFinish,
  playResearchDone,
  setSoundEnabled,
  unlockAudio,
} from "@/lib/sound";
import { CATEGORIES } from "@/lib/topic-data";
import { createTopicPicker, getCategory, getTopicPool } from "@/lib/topics";
import { SPEAKING_MINUTES, type Category, type Mode } from "@/types";

const SPINNABLE: readonly Phase[] = ["idle", "ready", "done"];

interface PracticeAppProps {
  /** Injectable for tests; defaults to the bundled, validated topics. */
  categories?: readonly Category[];
}

export function PracticeApp({ categories = CATEGORIES }: PracticeAppProps) {
  const [prefs, updatePrefs] = usePreferences();
  const [session, dispatch] = useReducer(sessionReducer, initialSessionState);
  const [picker] = useState(() => createTopicPicker());
  const spinButtonRef = useRef<HTMLButtonElement>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);

  const category = getCategory(categories, prefs.categoryId);
  const pool = getTopicPool(category, prefs.mode);
  const poolKey = `${prefs.mode}:${category?.id ?? "none"}`;

  const reel = useSpinReel({
    onLand: useCallback((topic: string) => dispatch({ type: "SPIN_END", topic }), []),
  });

  useEffect(() => setSoundEnabled(prefs.soundEnabled), [prefs.soundEnabled]);

  // Timer heartbeat + keep the screen awake during a timed phase.
  useSessionClock(
    isRunning(session),
    useCallback((now: number) => dispatch({ type: "TICK", now }), []),
  );
  useWakeLock(isTimedPhase(session.phase));
  // Lets page-level extras (the Quick Tip card) step aside while the overlay is open.
  useReportSessionActive(isSessionPhase(session.phase));

  // Phase-transition sounds. A skipped research shouldn't chime like a finished one.
  const skippedResearch = useRef(false);
  const prevPhase = useRef<Phase>(session.phase);
  useEffect(() => {
    const prev = prevPhase.current;
    prevPhase.current = session.phase;
    if (prev === "researching" && session.phase === "researchDone" && !skippedResearch.current) {
      playResearchDone();
    }
    if (prev === "speaking" && session.phase === "done") playFinish();
    skippedResearch.current = false;
  }, [session.phase]);

  const spinning = session.phase === "spinning";
  const speakingMs = prefs.speakingMinutes * 60_000;
  const researchMs = prefs.researchMinutes * 60_000;

  const spin = () => {
    if (!SPINNABLE.includes(session.phase)) return;
    const target = picker.next(poolKey, pool);
    if (!target) return;
    unlockAudio(); // must happen inside the click for iOS
    dispatch({ type: "END" }); // closes a finished session (no-op otherwise)
    dispatch({ type: "SPIN_START" });
    reel.spin(pool, target);
  };

  const changeMode = (mode: Mode) => {
    if (spinning || mode === prefs.mode) return;
    updatePrefs({ mode });
    reel.reset();
    dispatch({ type: "CLEAR" });
  };

  const changeCategory = (categoryId: string) => {
    if (spinning || categoryId === category?.id) return;
    updatePrefs({ categoryId });
    reel.reset();
    dispatch({ type: "CLEAR" });
  };

  const start = () => {
    unlockAudio();
    playClick();
    dispatch({ type: "START", mode: prefs.mode, speakingMs, researchMs, now: Date.now() });
  };

  if (!category) {
    return (
      <div role="alert" className="rounded-3xl border border-border bg-card p-8 text-center shadow-soft">
        <p className="font-serif text-3xl text-foreground">No topics available</p>
        <p className="mt-2 text-muted-foreground">The topic list couldn&apos;t be loaded. Please refresh the page.</p>
      </div>
    );
  }

  const cardState: TopicCardState =
    session.phase === "idle" ? "empty" : spinning ? "spinning" : "landed";
  const shownTopic = spinning ? (reel.display ?? session.topic) : session.topic;

  return (
    <div className="flex flex-1 flex-col items-center gap-5 short:gap-4 tiny:gap-3 micro:gap-2">
      <div className="flex w-full flex-col items-center gap-2.5 tiny:gap-2">
        <ModeSelector value={prefs.mode} onChange={changeMode} disabled={spinning} />
        <p className="text-center text-sm text-muted-foreground micro:hidden" data-testid="mode-blurb">
          {MODE_INFO[prefs.mode].blurb}
        </p>
        <CategorySelector
          categories={categories}
          value={category.id}
          onChange={changeCategory}
          disabled={spinning}
        />
      </div>

      <TopicCard
        state={cardState}
        topic={shownTopic}
        frameKey={reel.tickKey}
        categoryLabel={category.label}
      />

      <div className="flex w-full flex-col items-center gap-1.5">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
          <span className="text-sm font-medium text-foreground">Speaking time</span>
          <DurationToggle
            label="Speaking time"
            options={SPEAKING_MINUTES}
            value={prefs.speakingMinutes}
            onChange={(speakingMinutes) => updatePrefs({ speakingMinutes })}
          />
        </div>
        {prefs.mode === "deep-research" && (
          <p className="text-xs text-muted-foreground" data-testid="research-time-note">
            Research time: {formatMinutes(prefs.researchMinutes)} · change it in Settings
          </p>
        )}
      </div>

      <PracticeControls
        mode={prefs.mode}
        hasTopic={session.topic !== null && !spinning}
        spinning={spinning}
        onSpin={spin}
        onStart={start}
        spinRef={spinButtonRef}
        startRef={startButtonRef}
      />

      <SessionOverlay
        session={session}
        speakingMinutes={prefs.speakingMinutes}
        onPause={() => {
          playClick();
          dispatch({ type: "PAUSE", now: Date.now() });
        }}
        onResume={() => {
          playClick();
          dispatch({ type: "RESUME", now: Date.now() });
        }}
        onReset={() => dispatch({ type: "RESET" })}
        onSkipResearch={() => {
          skippedResearch.current = true;
          playClick();
          dispatch({ type: "SKIP_RESEARCH" });
        }}
        onStartSpeaking={() => {
          unlockAudio();
          playClick();
          dispatch({ type: "START_SPEAKING", speakingMs, now: Date.now() });
        }}
        onEnd={() => dispatch({ type: "END" })}
        onNewTopic={spin}
        onCloseAutoFocus={(event) => {
          // Runs after the close has committed, so read the live DOM: Start
          // after "End session", Spin when "New topic" started a spin.
          event.preventDefault();
          const startButton = startButtonRef.current;
          (startButton && !startButton.disabled ? startButton : spinButtonRef.current)?.focus();
        }}
      />
    </div>
  );
}
