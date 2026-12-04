import type { Category, Mode, TopicData } from "@/types";

export type Rng = () => number;

export interface ValidationResult {
  data: TopicData;
  errors: string[];
}

const MIN_TOPICS_PER_LIST = 2;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Trimmed, non-empty, de-duplicated (case-insensitive) list of strings. */
function cleanTopicList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const text = item.trim();
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

/**
 * Validate untrusted topic JSON. Never throws: invalid categories are dropped
 * and described in `errors`, so a single bad entry can't take the app down.
 */
export function validateTopicData(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isRecord(raw) || !Array.isArray(raw.categories)) {
    return {
      data: { version: 1, categories: [] },
      errors: ["Topic data must be an object with a `categories` array."],
    };
  }

  const ids = new Set<string>();
  const categories: Category[] = [];

  raw.categories.forEach((entry, index) => {
    if (!isRecord(entry)) {
      errors.push(`Category #${index} is not an object.`);
      return;
    }
    const id = typeof entry.id === "string" ? entry.id.trim() : "";
    const label = typeof entry.label === "string" ? entry.label.trim() : "";
    if (!id || !label) {
      errors.push(`Category #${index} is missing an id or label.`);
      return;
    }
    if (ids.has(id)) {
      errors.push(`Duplicate category id "${id}".`);
      return;
    }
    const quickFire = cleanTopicList(entry.quickFire);
    const deepResearch = cleanTopicList(entry.deepResearch);
    if (quickFire.length < MIN_TOPICS_PER_LIST || deepResearch.length < MIN_TOPICS_PER_LIST) {
      errors.push(
        `Category "${id}" needs at least ${MIN_TOPICS_PER_LIST} topics in each list.`,
      );
      return;
    }
    ids.add(id);
    categories.push({ id, label, quickFire, deepResearch });
  });

  const version = typeof raw.version === "number" ? raw.version : 1;
  return { data: { version, categories }, errors };
}

export function getCategory(categories: readonly Category[], id: string): Category | undefined {
  return categories.find((c) => c.id === id) ?? categories[0];
}

export function getTopicPool(category: Category | undefined, mode: Mode): string[] {
  if (!category) return [];
  return mode === "deep-research" ? category.deepResearch : category.quickFire;
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface TopicPicker {
  /** Draw the next topic for `key` from `pool`, or null if the pool is empty. */
  next(key: string, pool: readonly string[]): string | null;
}

/**
 * Shuffle-bag picker: every topic in a pool is drawn once before any repeats,
 * and a topic is never drawn twice in a row, including across a reshuffle.
 * Bags are tracked per key (e.g. `${mode}:${categoryId}`).
 */
export function createTopicPicker(rng: Rng = Math.random): TopicPicker {
  const bags = new Map<string, string[]>();
  const last = new Map<string, string>();

  return {
    next(key, pool) {
      if (pool.length === 0) return null;
      if (pool.length === 1) {
        last.set(key, pool[0]);
        return pool[0];
      }

      let bag = bags.get(key);
      // Refill when empty, or when the pool changed under us (stale entries).
      if (!bag || bag.length === 0 || bag.some((t) => !pool.includes(t))) {
        bag = shuffle(pool, rng);
        const previous = last.get(key);
        // Bag is drawn from the end; never start a new bag with the previous topic.
        if (previous !== undefined && bag[bag.length - 1] === previous) {
          [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
        }
        bags.set(key, bag);
      }

      const topic = bag.pop() as string;
      last.set(key, topic);
      return topic;
    },
  };
}
