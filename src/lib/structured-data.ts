/**
 * Schema.org graphs. Only types that genuinely describe this site are used:
 * an Organization (the Yapper brand), the WebSite, the free WebApplication,
 * and per-page WebPage / BreadcrumbList / FAQPage. No ratings, reviews or
 * other claims that can't be backed up.
 */
import { CATEGORY_LABELS, CONTENT_UPDATED, FAQ, TOTAL_TOPICS } from "@/lib/content";
import { INSTAGRAM_URL, SITE_DESCRIPTION, SITE_NAME, absoluteUrl } from "@/lib/site";

const ORG_ID = absoluteUrl("/#organization");
const WEBSITE_ID = absoluteUrl("/#website");
const APP_ID = absoluteUrl("/#app");

const organization = {
  "@type": "Organization",
  "@id": ORG_ID,
  name: SITE_NAME,
  url: absoluteUrl("/"),
  logo: { "@type": "ImageObject", url: absoluteUrl("/apple-icon"), width: 180, height: 180 },
  sameAs: [INSTAGRAM_URL],
};

const website = {
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: SITE_NAME,
  url: absoluteUrl("/"),
  description: SITE_DESCRIPTION,
  inLanguage: "en",
  publisher: { "@id": ORG_ID },
};

export function homeGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      organization,
      website,
      {
        "@type": "WebApplication",
        "@id": APP_ID,
        name: SITE_NAME,
        url: absoluteUrl("/"),
        description: SITE_DESCRIPTION,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Any (web browser)",
        browserRequirements: "Requires JavaScript",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        featureList: [
          `${TOTAL_TOPICS} speaking topics in ${CATEGORY_LABELS.length} categories`,
          "Quick Fire mode: speak with no preparation",
          "Deep Research mode: timed research, then speak",
          "Speaking timer with What? / So what? / Now what? prompts",
          "No account; settings stay in your browser",
        ],
        publisher: { "@id": ORG_ID },
      },
      {
        "@type": "WebPage",
        "@id": absoluteUrl("/#webpage"),
        url: absoluteUrl("/"),
        name: "Yapper: impromptu speaking practice with random topics",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": APP_ID },
        inLanguage: "en",
      },
    ],
  };
}

function breadcrumbs(name: string, path: string) {
  return {
    "@type": "BreadcrumbList",
    "@id": absoluteUrl(`${path}#breadcrumbs`),
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name, item: absoluteUrl(path) },
    ],
  };
}

function webPage(name: string, path: string, description: string) {
  return {
    "@type": "WebPage",
    "@id": absoluteUrl(`${path}#webpage`),
    url: absoluteUrl(path),
    name,
    description,
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORG_ID },
    breadcrumb: { "@id": absoluteUrl(`${path}#breadcrumbs`) },
    dateModified: CONTENT_UPDATED,
    inLanguage: "en",
  };
}

export function guideGraph(title: string, description: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      organization,
      website,
      { ...webPage(title, "/guide", description), about: { "@id": APP_ID } },
      breadcrumbs("Guide", "/guide"),
      {
        "@type": "FAQPage",
        "@id": absoluteUrl("/guide#faq"),
        isPartOf: { "@id": absoluteUrl("/guide#webpage") },
        mainEntity: FAQ.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      },
    ],
  };
}

export function privacyGraph(title: string, description: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [organization, website, webPage(title, "/privacy", description), breadcrumbs("Privacy", "/privacy")],
  };
}
