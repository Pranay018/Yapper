/**
 * Public-facing copy for the Guide page, its FAQ and structured data.
 * Every statement here describes what the app really does. Keep it that way:
 * if a feature changes, update this file (tests check the key numbers).
 */
import { CATEGORIES } from "@/lib/topic-data";
import { RESEARCH_MINUTES, SPEAKING_MINUTES } from "@/types";

/** Bump when the Guide or Privacy copy changes (feeds sitemap + "Last updated"). */
export const CONTENT_UPDATED = "2026-12-04";

export const CATEGORY_LABELS = CATEGORIES.map((c) => c.label);
export const TOTAL_TOPICS = CATEGORIES.reduce(
  (sum, c) => sum + c.quickFire.length + c.deepResearch.length,
  0,
);

const list = (items: readonly (string | number)[], unit = "") =>
  items.map((i) => `${i}${unit}`).join(", ").replace(/, ([^,]*)$/, " or $1");

export const SPEAKING_OPTIONS = list(SPEAKING_MINUTES);
export const RESEARCH_OPTIONS = list(RESEARCH_MINUTES);

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ: readonly FaqItem[] = [
  {
    question: "What is Yapper?",
    answer: `Yapper is a free, browser-based tool for practicing impromptu speaking. It gives you a random topic and a countdown timer, so you can practice organizing your thoughts and speaking out loud without a script.`,
  },
  {
    question: "What is impromptu speaking?",
    answer:
      "Impromptu speaking means talking about a topic with little or no time to prepare. It comes up in job interviews, meetings, class discussions, debates and speaking clubs, anywhere you're asked a question and have to answer clearly on the spot.",
  },
  {
    question: "How do I practice impromptu speaking with Yapper?",
    answer: `Pick a mode and a category, choose a speaking time (${SPEAKING_OPTIONS} minutes), then press Spin to get a random topic. Press Start and talk about it out loud until the timer ends. While you speak, three prompts (What? So what? Now what?) light up in turn to help you move from introducing the topic to explaining why it matters to wrapping up.`,
  },
  {
    question: "What's the difference between Quick Fire and Deep Research?",
    answer: `Quick Fire is for thinking on your feet: you get a familiar, everyday topic and start speaking straight away. Deep Research gives you a concept worth looking up, plus a research timer (${RESEARCH_OPTIONS} minutes, set in Settings) with a short guide, and then you speak.`,
  },
  {
    question: "What is the “What? So what? Now what?” structure?",
    answer:
      "It's a simple three-part way to organize a short talk. What: say plainly what the topic is. So what: explain why it matters and who it affects. Now what: give an example, your view, or what should happen next. It comes from a well-known reflective-practice model (Rolfe, Freshwater and Jasper, 2001) and works well as a speech outline when you have no time to plan.",
  },
  {
    question: "What topics are included?",
    answer: `${TOTAL_TOPICS} topics across ${CATEGORY_LABELS.length} categories: ${list(CATEGORY_LABELS).replace(" or ", " and ")}. Each category has its own Quick Fire list and Deep Research list, and during a visit Yapper won't repeat a topic until you've seen the rest of that list.`,
  },
  {
    question: "How often should I practice?",
    answer:
      "Short, regular sessions beat occasional long ones. One or two 1–2 minute speeches a day is a realistic place to start. When that feels comfortable, move up to longer speaking times or try Deep Research.",
  },
  {
    question: "Is Yapper free? Do I need an account?",
    answer: "Yes, it's free, and there's no account or sign-up. Open the site and start practicing.",
  },
  {
    question: "Does Yapper record my voice?",
    answer:
      "No. Yapper never asks for or uses your microphone. It only shows the topic and runs the timer; you speak out loud on your own. Your settings are saved only in your browser.",
  },
  {
    question: "Does it work on my phone?",
    answer:
      "Yes. Yapper works in modern mobile and desktop browsers. Where the browser supports it, the screen stays awake while the timer runs.",
  },
];
