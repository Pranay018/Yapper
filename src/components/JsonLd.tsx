import { jsonLd } from "@/lib/site";

/** Inline Schema.org JSON-LD. Data is escaped so it can't break out of the tag. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}
