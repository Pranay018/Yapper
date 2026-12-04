"use client";

import type { Ref } from "react";
import { BookOpen, Mic, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { unlockAudio } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { Mode } from "@/types";

interface PracticeControlsProps {
  mode: Mode;
  hasTopic: boolean;
  spinning: boolean;
  onSpin: () => void;
  onStart: () => void;
  spinRef?: Ref<HTMLButtonElement>;
  startRef?: Ref<HTMLButtonElement>;
}

const base = "h-12 rounded-full px-6 text-base font-semibold transition-all [&_svg]:size-[18px]!";
const solid = "bg-primary text-primary-foreground shadow-lift hover:bg-primary-hover hover:-translate-y-px";
const outline =
  "border border-lavender bg-card text-primary shadow-soft hover:bg-lavender-light hover:text-primary hover:-translate-y-px";

export function PracticeControls({
  mode,
  hasTopic,
  spinning,
  onSpin,
  onStart,
  spinRef,
  startRef,
}: PracticeControlsProps) {
  const research = mode === "deep-research";
  // Before a topic exists, Spin is the main action; afterwards, Start is.
  const startIsPrimary = hasTopic && !spinning;

  return (
    <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:justify-center">
      <Button
        ref={spinRef}
        type="button"
        // Wake the audio device on press, a beat before the click, so the
        // first ticks of the reel aren't lost while it starts up.
        onPointerDown={unlockAudio}
        onClick={() => {
          if (!spinning) onSpin();
        }}
        // aria-disabled rather than `disabled`: a natively disabled button
        // drops keyboard focus to <body> for the length of the spin.
        aria-disabled={spinning}
        aria-busy={spinning}
        className={cn(
          base,
          startIsPrimary ? outline : solid,
          "sm:min-w-40 aria-disabled:pointer-events-none aria-disabled:opacity-50",
        )}
      >
        <Shuffle aria-hidden />
        {spinning ? "Spinning…" : hasTopic ? "Spin again" : "Spin"}
      </Button>
      <Button
        ref={startRef}
        type="button"
        onClick={onStart}
        disabled={!hasTopic || spinning}
        className={cn(base, startIsPrimary ? solid : outline, "sm:min-w-44")}
      >
        {research ? <BookOpen aria-hidden /> : <Mic aria-hidden />}
        {research ? "Start research" : "Start speaking"}
      </Button>
    </div>
  );
}
