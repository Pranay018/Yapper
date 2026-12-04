import { describe, expect, it } from "vitest";
import { CATEGORY_LABELS, FAQ, RESEARCH_OPTIONS, SPEAKING_OPTIONS, TOTAL_TOPICS } from "@/lib/content";
import { SITE_DESCRIPTION, absoluteUrl, jsonLd, pageMetadata } from "@/lib/site";
import { guideGraph, homeGraph } from "@/lib/structured-data";

describe("public copy matches the real app", () => {
  it("topic and category counts in the description are true", () => {
    // If topics change, update SITE_DESCRIPTION and the OG image copy.
    expect(SITE_DESCRIPTION).toContain(`${TOTAL_TOPICS} topics in ${CATEGORY_LABELS.length} categories`);
  });

  it("speaking and research options are listed from the real settings", () => {
    expect(SPEAKING_OPTIONS).toBe("1, 2, 3 or 5");
    expect(RESEARCH_OPTIONS).toBe("5, 10, 15, 20 or 30");
    expect(SITE_DESCRIPTION).toContain("1–5 minute timer");
  });

  it("FAQ questions are unique and answered", () => {
    const qs = FAQ.map((f) => f.question);
    expect(new Set(qs).size).toBe(qs.length);
    FAQ.forEach((f) => expect(f.answer.length).toBeGreaterThan(40));
  });
});

describe("structured data", () => {
  it("escapes < so JSON-LD can't close its script tag", () => {
    const out = jsonLd({ x: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).x).toBe("</script><script>alert(1)</script>");
  });

  it("home graph has no ratings or reviews (nothing we can't back up)", () => {
    const text = JSON.stringify(homeGraph());
    expect(text).not.toMatch(/aggregateRating|review/i);
  });

  it("FAQPage mirrors the FAQ content exactly", () => {
    const faq = guideGraph("t", "d")["@graph"].find((n) => n["@type"] === "FAQPage") as {
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(faq.mainEntity.map((q) => q.name)).toEqual(FAQ.map((f) => f.question));
    expect(faq.mainEntity.map((q) => q.acceptedAnswer.text)).toEqual(FAQ.map((f) => f.answer));
  });
});

describe("pageMetadata", () => {
  it("keeps the share image, site name and large card on sub-pages", () => {
    const m = pageMetadata({ title: "Guide", description: "d", path: "/guide" });
    expect(m.alternates?.canonical).toBe("/guide");
    expect(m.openGraph).toMatchObject({ siteName: "Yapper", url: "/guide" });
    expect(JSON.stringify(m.openGraph)).toContain("/opengraph-image");
    expect(m.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("builds absolute URLs against the site origin", () => {
    expect(absoluteUrl("/guide")).toMatch(/^https?:\/\/[^/]+\/guide$/);
  });
});
