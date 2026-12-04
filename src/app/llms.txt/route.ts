import { CATEGORY_LABELS, FAQ, RESEARCH_OPTIONS, SPEAKING_OPTIONS, TOTAL_TOPICS } from "@/lib/content";
import { INSTAGRAM_URL, SITE_DESCRIPTION, absoluteUrl } from "@/lib/site";

// Plain-text summary for AI agents (https://llmstxt.org). Generated at build
// time from the same content as the Guide, so it can't drift from the site.
export function GET() {
  const body = `# Yapper

> ${SITE_DESCRIPTION}

Yapper is a free, browser-based impromptu speaking practice tool. There is no account and no microphone access; settings are stored only in the user's browser. The site counts anonymous, cookie-free page views (Vercel Web Analytics).

## Key facts

- Modes: Quick Fire (speak immediately, no preparation) and Deep Research (timed research with a What? / So what? / Now what? guide, then speak).
- Speaking timer: ${SPEAKING_OPTIONS} minutes. Research timer: ${RESEARCH_OPTIONS} minutes.
- Topics: ${TOTAL_TOPICS} topics in ${CATEGORY_LABELS.length} categories (${CATEGORY_LABELS.join(", ")}).
- Price: free.

## Pages

- [Practice tool](${absoluteUrl("/")}): spin a random topic and speak against the timer.
- [Guide and FAQ](${absoluteUrl("/guide")}): how to practice impromptu speaking with Yapper.
- [Privacy policy](${absoluteUrl("/privacy")}): what is (and isn't) stored.

## FAQ

${FAQ.map((f) => `### ${f.question}\n\n${f.answer}`).join("\n\n")}

## Contact

- Instagram: ${INSTAGRAM_URL}
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
