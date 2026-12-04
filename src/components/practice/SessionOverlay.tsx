"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ResearchGuide } from "@/components/practice/ResearchGuide";
import { SpeechArc } from "@/components/practice/SpeechArc";
import { TimerRing } from "@/components/practice/TimerRing";
import { formatMinutes } from "@/lib/format";
import {
  elapsedFraction,
  isPaused,
  isRunning,
  isSessionPhase,
  remainingSeconds,
  speechStage,
  type SessionState,
} from "@/lib/session";
import { cn } from "@/lib/utils";

export interface SessionOverlayProps {
  session: SessionState;
  speakingMinutes: number;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onSkipResearch: () => void;
  onStartSpeaking: () => void;
  onEnd: () => void;
  onNewTopic: () => void;
  /**
   * Where focus goes when the overlay closes. The dialog has no trigger
   * element, so without this Radix sends focus to <body>.
   */
  onCloseAutoFocus?: (event: Event) => void;
}

export const CONFIRM_AFTER_MS = 5_000;

const btn = "h-12 rounded-full px-6 text-base font-semibold [&_svg]:size-[18px]!";
const solid = "bg-primary text-primary-foreground shadow-lift hover:bg-primary-hover";
const outline = "border border-lavender bg-card text-primary hover:bg-lavender-light hover:text-primary";

export function SessionOverlay(props: SessionOverlayProps) {
  const { session, speakingMinutes } = props;
  const { phase, topic } = session;
  const open = isSessionPhase(phase);

  const [confirming, setConfirming] = useState(false);
  const resumeAfterConfirm = useRef(false);
  const primaryRef = useRef<HTMLButtonElement>(null);

  const running = isRunning(session);
  const paused = isPaused(session);
  const research = phase === "researching";
  const speaking = phase === "speaking";
  const timed = research || speaking;
  // Only ask before discarding real progress (a few seconds in isn't worth a prompt).
  const hasProgress = timed && session.durationMs - session.remainingMs >= CONFIRM_AFTER_MS;

  // When the action row swaps (Pause ⇄ Resume, phase change), the focused
  // button unmounts; hand focus to the new primary action.
  useEffect(() => {
    if (open) primaryRef.current?.focus();
  }, [open, phase, paused, confirming]);

  const requestEnd = () => {
    if (!hasProgress) {
      props.onEnd();
      return;
    }
    resumeAfterConfirm.current = running;
    if (running) props.onPause();
    setConfirming(true);
  };

  const keepGoing = () => {
    setConfirming(false);
    if (resumeAfterConfirm.current) props.onResume();
    resumeAfterConfirm.current = false;
  };

  const confirmEnd = () => {
    setConfirming(false);
    resumeAfterConfirm.current = false;
    props.onEnd();
  };

  const phaseBadge = research
    ? { icon: BookOpen, label: "Research" }
    : phase === "researchDone"
      ? { icon: CheckCircle2, label: "Research done" }
      : phase === "done"
        ? { icon: CheckCircle2, label: "Finished" }
        : { icon: Mic, label: "Speaking" };
  const BadgeIcon = phaseBadge.icon;

  const status = confirming
    ? "End this session? Your progress on this timer will be lost."
    : paused
      ? "Paused"
      : research
        ? "Research the topic. Use the guide below."
        : phase === "researchDone"
          ? `Research complete. Up next: ${formatMinutes(speakingMinutes)} of speaking.`
          : phase === "done"
            ? "Time's up. Nice work!"
            : "Speak!";

  const caption = paused ? "Paused" : phase === "done" ? "Done" : phase === "researchDone" ? "Ready" : "Remaining";

  return (
    <Dialog open={open}>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          primaryRef.current?.focus();
        }}
        onEscapeKeyDown={(e) => {
          // Esc never discards a session: it pauses (or backs out of the confirm).
          e.preventDefault();
          if (confirming) keepGoing();
          else if (running) props.onPause();
        }}
        onInteractOutside={(e) => e.preventDefault()}
        onCloseAutoFocus={props.onCloseAutoFocus}
        className="top-0 left-0 flex h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-background p-0 ring-0 sm:max-w-none"
      >
        <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 sm:pt-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lavender-soft bg-lavender-light px-3 py-1.5 text-xs font-semibold tracking-wide text-primary uppercase">
            <BadgeIcon className="size-3.5" aria-hidden />
            {phaseBadge.label}
          </span>
          {!confirming && (
            <Button
              type="button"
              variant="ghost"
              onClick={phase === "done" ? props.onEnd : requestEnd}
              className="h-10 rounded-full px-4 text-sm font-medium text-foreground hover:bg-lavender-light hover:text-primary"
            >
              <X className="size-4" aria-hidden />
              {phase === "done" ? "Close" : "End session"}
            </Button>
          )}
        </div>

        <div className="flex flex-1 flex-col items-center justify-center-safe gap-5 overflow-y-auto px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] text-center sm:gap-7 sm:px-8">
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">Your topic</p>
            <DialogTitle className="max-w-[22ch] font-serif text-[clamp(2.25rem,8vw,3.5rem)] leading-[1.08] font-normal tracking-tight text-balance text-foreground">
              {topic}
            </DialogTitle>
          </div>

          {(speaking || phase === "done") && <SpeechArc stage={speechStage(session)} />}

          <TimerRing
            progress={phase === "researchDone" ? 1 : elapsedFraction(session)}
            seconds={remainingSeconds(session)}
            variant={research ? "research" : "speaking"}
            caption={caption}
            finished={phase === "done"}
          />

          <DialogDescription
            aria-live="polite"
            className={cn(
              "max-w-md text-base text-foreground sm:text-lg",
              phase === "done" && "font-semibold text-primary",
            )}
          >
            {status}
          </DialogDescription>

          <div className="flex w-full max-w-md flex-wrap items-center justify-center gap-3 [&>button]:flex-1 sm:[&>button]:flex-none">
            {confirming ? (
              <>
                <Button ref={primaryRef} autoFocus type="button" onClick={keepGoing} className={cn(btn, solid)}>
                  Keep going
                </Button>
                <Button
                  type="button"
                  onClick={confirmEnd}
                  className={cn(btn, "border border-destructive/30 bg-card text-destructive hover:bg-destructive/5")}
                >
                  End session
                </Button>
              </>
            ) : (
              <>
                {timed && running && (
                  <Button ref={primaryRef} type="button" onClick={props.onPause} className={cn(btn, solid)}>
                    <Pause aria-hidden />
                    Pause
                  </Button>
                )}
                {timed && paused && (
                  <>
                    <Button ref={primaryRef} type="button" onClick={props.onResume} className={cn(btn, solid)}>
                      <Play aria-hidden />
                      Resume
                    </Button>
                    <Button type="button" onClick={props.onReset} className={cn(btn, outline)}>
                      <RotateCcw aria-hidden />
                      Reset
                    </Button>
                  </>
                )}
                {research && (
                  <Button type="button" onClick={props.onSkipResearch} className={cn(btn, outline)}>
                    <CheckCircle2 aria-hidden />
                    Done researching
                  </Button>
                )}
                {phase === "researchDone" && (
                  <Button ref={primaryRef} type="button" onClick={props.onStartSpeaking} className={cn(btn, solid)}>
                    <Mic aria-hidden />
                    I&apos;m ready to speak
                  </Button>
                )}
                {phase === "done" && (
                  <>
                    <Button ref={primaryRef} type="button" onClick={props.onNewTopic} className={cn(btn, solid)}>
                      <Shuffle aria-hidden />
                      New topic
                    </Button>
                    <Button type="button" onClick={props.onStartSpeaking} className={cn(btn, outline)}>
                      <RotateCcw aria-hidden />
                      Practice again
                    </Button>
                  </>
                )}
              </>
            )}
          </div>

          {research && <ResearchGuide />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
