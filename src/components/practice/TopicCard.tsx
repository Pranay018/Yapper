import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export type TopicCardState = "empty" | "spinning" | "landed";

interface TopicCardProps {
  state: TopicCardState;
  topic: string | null;
  /** Changes on every reel step so each frame re-runs its animation. */
  frameKey?: number;
  categoryLabel: string;
}

const EYEBROW: Record<TopicCardState, string> = {
  empty: "Ready when you are",
  spinning: "Spinning…",
  landed: "Your topic",
};

export function TopicCard({ state, topic, frameKey = 0, categoryLabel }: TopicCardProps) {
  return (
    <section
      aria-label="Topic"
      data-state={state}
      className="relative flex w-full flex-[1_0_auto] flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border border-lavender-soft bg-lavender-light px-6 py-5 text-center shadow-soft sm:max-h-[26rem] sm:px-10 tiny:py-4 micro:py-3"
    >
      {/* one soft glow, purely decorative */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 size-72 -translate-x-1/2 rounded-full bg-lavender/15 blur-3xl"
      />
      {/* primary-hover (darker) keeps ≥4.5:1 even where the glow tints the card */}
      <p className="relative flex items-center gap-1.5 text-xs font-semibold tracking-[0.18em] text-primary-hover uppercase">
        {state === "landed" && <Sparkles className="size-3.5" aria-hidden />}
        {EYEBROW[state]}
      </p>

      {state === "empty" || !topic ? (
        <>
          <p className="relative font-serif text-[clamp(2rem,6svh,3rem)] leading-tight text-foreground">
            Spin for a topic
          </p>
          <p className="relative max-w-xs text-sm text-primary">
            Draws a random <span className="font-semibold">{categoryLabel}</span> topic
          </p>
        </>
      ) : (
        <p
          key={state === "spinning" ? frameKey : `landed-${topic}`}
          data-testid="topic-text"
          className={cn(
            "relative max-w-[18ch] font-serif text-[clamp(2.5rem,min(10vw,7.5svh),4.25rem)] leading-[1.05] tracking-tight text-balance break-words text-foreground",
            state === "spinning" ? "animate-tick opacity-80" : "animate-topic-in",
          )}
        >
          {topic}
        </p>
      )}

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {state === "landed" && topic ? `Your topic: ${topic}` : ""}
      </p>
    </section>
  );
}
