import { ChevronDown } from "lucide-react";

export const QUICK_TIP_TITLE = "Quick Tip: How to practice";

export const QUICK_TIP_STEPS = [
  "Grab a pen & notebook.",
  "Spin a topic.",
  "Write one page on it. Don't edit, just get your thoughts down.",
  "Pause and think: What's your main point? One example? How will you end?",
  "Put the page away and speak it out loud before the timer ends.",
  "Do it again. Small daily reps build real confidence.",
] as const;

export const QUICK_TIP_FOOTER =
  "Writing first, then speaking, trains you to think clearly under pressure.";

function QuickTipSteps() {
  return (
    <>
      <ol className="grid gap-2.5 short:gap-2 tiny:gap-1.5">
        {QUICK_TIP_STEPS.map((step, i) => (
          <li key={step} className="flex gap-2.5 text-sm leading-snug text-foreground tiny:text-[0.8rem]">
            <span
              aria-hidden
              className="grid size-6 shrink-0 place-items-center rounded-full bg-card text-xs font-bold text-primary shadow-soft"
            >
              {i + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 border-t border-lavender-soft pt-3 text-xs text-primary italic short:mt-2.5 short:pt-2.5 tiny:hidden">
        {QUICK_TIP_FOOTER}
      </p>
    </>
  );
}

/** Desktop: a card that sits beside the practice area. */
export function QuickTipCard() {
  return (
    <aside
      aria-label="Quick tip"
      className="rounded-2xl border border-lavender-soft bg-lavender-light p-4 text-left short:p-3.5 tiny:p-3"
    >
      <h2 className="mb-3 text-sm font-semibold text-foreground short:mb-2.5 tiny:mb-2">
        <span aria-hidden>💡 </span>
        {QUICK_TIP_TITLE}
      </h2>
      <QuickTipSteps />
    </aside>
  );
}

/** Mobile/tablet: the same tips behind a collapsed disclosure. */
export function QuickTipDisclosure() {
  return (
    <aside aria-label="Quick tip" className="mx-auto w-full max-w-md">
      <details className="group rounded-2xl border border-lavender-soft bg-lavender-light text-left">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 py-2 text-sm font-semibold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <span>
            <span aria-hidden>💡 </span>
            Quick Tip
          </span>
          <ChevronDown aria-hidden className="size-4 text-primary transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-4 pb-4">
          <p className="mb-2.5 text-sm font-medium text-primary">How to practice</p>
          <QuickTipSteps />
        </div>
      </details>
    </aside>
  );
}
