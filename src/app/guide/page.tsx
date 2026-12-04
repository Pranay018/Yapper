import type { Metadata } from "next";
import { ContentPage, PracticeCta } from "@/components/ContentPage";
import { JsonLd } from "@/components/JsonLd";
import { QUICK_TIP_FOOTER, QUICK_TIP_STEPS } from "@/components/practice/QuickTipCard";
import { CONTENT_UPDATED, FAQ } from "@/lib/content";
import { pageMetadata } from "@/lib/site";
import { guideGraph } from "@/lib/structured-data";

const title = "How to practice impromptu speaking with Yapper";
const description =
  "A practical guide to impromptu speaking practice: how Yapper's Quick Fire and Deep Research modes work, the What? So what? Now what? structure, a daily routine, and answers to common questions.";

export const metadata: Metadata = pageMetadata({
  title: "How to practice impromptu speaking",
  socialTitle: title,
  description,
  path: "/guide",
  type: "article",
});

const h2 = "text-2xl font-bold tracking-tight text-foreground";
const body = "text-base leading-relaxed text-foreground/90";

export default function GuidePage() {
  return (
    <ContentPage
      crumb="Guide"
      title={title}
      updated={CONTENT_UPDATED}
      intro={
        <p>
          Yapper is a free tool for practicing impromptu speaking. Spin a random topic, then talk
          about it out loud before the timer runs out. This guide covers how it works and how to
          get the most out of each session.
        </p>
      }
    >
      <JsonLd data={guideGraph(title, description)} />

      <section aria-labelledby="routine">
        <h2 id="routine" className={h2}>
          A simple daily routine
        </h2>
        <p className={`mt-3 ${body}`}>
          Writing first and then speaking trains you to organize your thoughts before you open your
          mouth. Try this with any topic:
        </p>
        <ol className="mt-4 grid gap-3">
          {QUICK_TIP_STEPS.map((step, i) => (
            <li
              key={step}
              className="flex gap-3 rounded-2xl border border-lavender-soft bg-lavender-light p-3.5 text-sm leading-snug text-foreground"
            >
              <span
                aria-hidden
                className="grid size-7 shrink-0 place-items-center rounded-full bg-card text-xs font-bold text-primary shadow-soft"
              >
                {i + 1}
              </span>
              <span className="pt-1">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-muted-foreground italic">{QUICK_TIP_FOOTER}</p>
      </section>

      <section aria-labelledby="faq">
        <h2 id="faq" className={h2}>
          Frequently asked questions
        </h2>
        <div className="mt-4 divide-y divide-border">
          {FAQ.map((item) => (
            <div key={item.question} className="py-5 first:pt-2">
              <h3 className="text-lg font-semibold text-foreground">{item.question}</h3>
              <p className={`mt-2 ${body}`}>{item.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="start" className="rounded-3xl border border-border bg-card p-6 text-center shadow-soft">
        <h2 id="start" className="text-xl font-bold text-foreground">
          Ready to try it?
        </h2>
        <p className="mt-2 mb-5 text-muted-foreground">Spin your first topic. It takes two minutes.</p>
        <PracticeCta />
      </section>
    </ContentPage>
  );
}
