import { formatClock, formatSpokenDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

interface TimerRingProps {
  /** 0 → 1 elapsed. */
  progress: number;
  seconds: number;
  variant: "speaking" | "research";
  caption: string;
  finished?: boolean;
}

const RADIUS = 88;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function TimerRing({ progress, seconds, variant, caption, finished }: TimerRingProps) {
  const clamped = Math.min(1, Math.max(0, progress));
  return (
    <div
      role="timer"
      aria-label={`${formatSpokenDuration(seconds)} remaining`}
      className={cn(
        "relative grid size-[min(68vw,38svh,300px)] min-h-44 min-w-44 place-items-center",
        finished && "animate-pulse-soft",
      )}
    >
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="100" cy="100" r={RADIUS} fill="var(--card)" stroke="var(--lavender-soft)" strokeWidth="10" />
        <circle
          cx="100"
          cy="100"
          r={RADIUS}
          fill="none"
          stroke={variant === "research" ? "var(--primary)" : "var(--lavender)"}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - clamped)}
          className="transition-[stroke-dashoffset] duration-200 ease-linear"
        />
      </svg>
      <div className="relative flex flex-col items-center">
        <span
          data-testid="timer-digits"
          className="text-[clamp(2.75rem,11vw,4.25rem)] leading-none font-semibold tracking-tight text-foreground tabular-nums"
        >
          {formatClock(seconds)}
        </span>
        <span className="mt-2 text-xs font-semibold tracking-[0.16em] text-primary uppercase">
          {caption}
        </span>
      </div>
    </div>
  );
}
