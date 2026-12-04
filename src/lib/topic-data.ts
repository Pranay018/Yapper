import rawTopics from "@/data/topics.json";
import { validateTopicData } from "@/lib/topics";

const { data, errors } = validateTopicData(rawTopics);

if (errors.length > 0 && process.env.NODE_ENV !== "production") {
  console.warn(`[topics] ${errors.length} problem(s) in topics.json:\n- ${errors.join("\n- ")}`);
}

/** Validated categories bundled at build time (no network request). */
export const CATEGORIES = data.categories;
