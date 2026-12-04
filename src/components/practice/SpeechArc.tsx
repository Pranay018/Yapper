import { Check } from "lucide-react";
import { SPEECH_ARC } from "@/lib/session";
import { cn } from "@/lib/utils";

const HINTS = ["Explain it", "Why it matters", "What follows"] as const;

/** Pacing guide: lights up each third of the speech as time passes. */
export function SpeechArc({ stage }: { stage: number }) {
  return (
    <ol aria-label="Speech structure" className="grid w-full max-w-lg grid-cols-3 gap-2 sm:gap-3">
      {SPEECH_ARC.map((label, i) => {
        const reached = i < stage;
        const current = i === stage - 1;
        return (
          <li
            key={label}
            aria-current={current ? "step" : undefined}
            data-reached={reached}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-2xl border px-2 py-2.5 text-center transition-all duration-300 sm:py-3",
              current && "border-primary bg-primary text-primary-foreground shadow-lift",
              reached && !current && "border-lavender-soft bg-lavender-soft text-primary",
              !reached && "border-border bg-card text-foreground",
            )}
          >
            <span className="flex items-center gap-1 text-sm font-semibold sm:text-base">
              {reached && !current && <Check className="size-3.5" aria-hidden />}
              {label}
            </span>
            <span
              className={cn(
                "text-[0.7rem] sm:text-xs",
                current ? "text-primary-foreground/90" : reached ? "text-primary" : "text-muted-foreground",
              )}
            >
              {HINTS[i]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
