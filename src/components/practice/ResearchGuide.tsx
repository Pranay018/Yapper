const STEPS = [
  { title: "What?", prompt: "What is it? Put it in one plain sentence." },
  { title: "So what?", prompt: "Why does it matter, and who does it affect?" },
  { title: "Now what?", prompt: "What follows? Find an example and form your take." },
] as const;

/** Research framework shown while the research timer runs. */
export function ResearchGuide() {
  return (
    <section aria-label="Research guide" className="w-full max-w-2xl">
      <ol className="grid gap-2 sm:grid-cols-3 sm:gap-3">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            className="flex gap-3 rounded-2xl border border-lavender-soft bg-lavender-light p-3.5 text-left sm:flex-col sm:gap-1.5 sm:p-4"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-card text-xs font-bold text-primary shadow-soft">
              {i + 1}
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">{step.title}</p>
              <p className="text-sm leading-snug text-primary">{step.prompt}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
