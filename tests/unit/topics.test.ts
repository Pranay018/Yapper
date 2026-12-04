import { describe, expect, it } from "vitest";
import rawTopics from "@/data/topics.json";
import {
  createTopicPicker,
  getCategory,
  getTopicPool,
  shuffle,
  validateTopicData,
  type Rng,
} from "@/lib/topics";

/** Deterministic PRNG (mulberry32) so randomness tests are reproducible. */
function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cat = (id: string, n = 3) => ({
  id,
  label: id.toUpperCase(),
  quickFire: Array.from({ length: n }, (_, i) => `${id}-quick-${i}`),
  deepResearch: Array.from({ length: n }, (_, i) => `${id}-deep-${i}`),
});

describe("bundled topics.json", () => {
  const { data, errors } = validateTopicData(rawTopics);

  it("validates with no errors", () => {
    expect(errors).toEqual([]);
  });

  it("has the 10 planned categories", () => {
    expect(data.categories.map((c) => c.id)).toEqual([
      "general",
      "technology",
      "business",
      "psychology",
      "science",
      "philosophy",
      "education",
      "society",
      "lifestyle",
      "environment",
    ]);
  });

  it("has a healthy pool in every category and mode", () => {
    for (const c of data.categories) {
      expect(c.quickFire.length, `${c.id} quickFire`).toBeGreaterThanOrEqual(20);
      expect(c.deepResearch.length, `${c.id} deep-research`).toBeGreaterThanOrEqual(12);
    }
  });

  it("keeps no duplicate topic inside any list", () => {
    for (const c of data.categories) {
      for (const list of [c.quickFire, c.deepResearch]) {
        expect(new Set(list.map((t) => t.toLowerCase())).size).toBe(list.length);
      }
    }
  });
});

describe("validateTopicData", () => {
  it("accepts valid data unchanged", () => {
    const raw = { version: 2, categories: [cat("a"), cat("b")] };
    const { data, errors } = validateTopicData(raw);
    expect(errors).toEqual([]);
    expect(data).toEqual(raw);
  });

  it.each([null, undefined, 42, "text", [], {}, { categories: "nope" }])(
    "returns an empty set (not a crash) for invalid root %j",
    (raw) => {
      const { data, errors } = validateTopicData(raw);
      expect(data.categories).toEqual([]);
      expect(errors).toHaveLength(1);
    },
  );

  it("drops malformed categories but keeps valid ones", () => {
    const { data, errors } = validateTopicData({
      categories: [
        cat("good"),
        "not-an-object",
        { label: "No id", quickFire: ["a", "b"], deepResearch: ["c", "d"] },
        { ...cat("thin"), quickFire: ["only one"] },
        { ...cat("missing-list"), deepResearch: undefined },
        cat("good"), // duplicate id
      ],
    });
    expect(data.categories.map((c) => c.id)).toEqual(["good"]);
    expect(errors).toHaveLength(5);
  });

  it("trims, drops empties/non-strings and de-duplicates topics", () => {
    const { data } = validateTopicData({
      categories: [
        {
          id: " x ",
          label: " X ",
          quickFire: ["  Alpha ", "alpha", "", "   ", 7, null, "Beta"],
          deepResearch: ["Gamma", "Delta"],
        },
      ],
    });
    expect(data.categories[0]).toEqual({
      id: "x",
      label: "X",
      quickFire: ["Alpha", "Beta"],
      deepResearch: ["Gamma", "Delta"],
    });
  });

  it("defaults the version when missing", () => {
    expect(validateTopicData({ categories: [] }).data.version).toBe(1);
  });
});

describe("category filtering", () => {
  const categories = [cat("tech"), cat("science")];

  it("finds a category by id", () => {
    expect(getCategory(categories, "science")?.id).toBe("science");
  });

  it("falls back to the first category for an unknown id", () => {
    expect(getCategory(categories, "does-not-exist")?.id).toBe("tech");
  });

  it("returns undefined when there are no categories", () => {
    expect(getCategory([], "tech")).toBeUndefined();
  });

  it("returns the list matching the mode", () => {
    expect(getTopicPool(categories[1], "quick-fire")).toEqual(categories[1].quickFire);
    expect(getTopicPool(categories[1], "deep-research")).toEqual(categories[1].deepResearch);
    expect(getTopicPool(undefined, "quick-fire")).toEqual([]);
  });
});

describe("shuffle", () => {
  it("returns a permutation without mutating the input", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = [...input];
    const out = shuffle(input, seeded(1));
    expect(input).toEqual(copy);
    expect([...out].sort((a, b) => a - b)).toEqual(copy);
  });

  it("actually changes order for some seeds", () => {
    const input = Array.from({ length: 10 }, (_, i) => i);
    const orders = new Set([1, 2, 3, 4, 5].map((s) => shuffle(input, seeded(s)).join()));
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe("createTopicPicker (random topic generation)", () => {
  const pool = ["a", "b", "c", "d", "e", "f"];

  it("only returns topics from the given pool", () => {
    const picker = createTopicPicker(seeded(3));
    for (let i = 0; i < 50; i++) expect(pool).toContain(picker.next("k", pool));
  });

  it("draws every topic once before repeating any (shuffle bag)", () => {
    const picker = createTopicPicker(seeded(7));
    const firstRound = pool.map(() => picker.next("k", pool));
    expect(new Set(firstRound).size).toBe(pool.length);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    "never repeats the same topic twice in a row, including across reshuffles (seed %i)",
    (seed) => {
      const picker = createTopicPicker(seeded(seed));
      let prev: string | null = null;
      for (let i = 0; i < 300; i++) {
        const next = picker.next("k", pool);
        expect(next).not.toBe(prev);
        prev = next;
      }
    },
  );

  it("never repeats immediately even with a two-item pool", () => {
    const picker = createTopicPicker(seeded(11));
    let prev: string | null = null;
    for (let i = 0; i < 100; i++) {
      const next = picker.next("pair", ["x", "y"]);
      expect(next).not.toBe(prev);
      prev = next;
    }
  });

  it("keeps a separate bag per key (category/mode)", () => {
    const picker = createTopicPicker(seeded(5));
    const other = ["p", "q", "r"];
    const a = pool.map(() => picker.next("a", pool));
    const b = other.map(() => picker.next("b", other));
    expect(new Set(a).size).toBe(pool.length);
    expect(new Set(b).size).toBe(other.length);
  });

  it("handles empty and single-item pools", () => {
    const picker = createTopicPicker(seeded(1));
    expect(picker.next("empty", [])).toBeNull();
    expect(picker.next("one", ["solo"])).toBe("solo");
    expect(picker.next("one", ["solo"])).toBe("solo");
  });

  it("refills from the new pool if a pool changes under the same key", () => {
    const picker = createTopicPicker(seeded(2));
    picker.next("k", ["old1", "old2", "old3"]);
    const fresh = ["n1", "n2", "n3"];
    for (let i = 0; i < 6; i++) expect(fresh).toContain(picker.next("k", fresh));
  });

  it("is roughly uniform over many draws (Math.random)", () => {
    const picker = createTopicPicker();
    const counts = new Map<string, number>();
    const draws = 6000;
    for (let i = 0; i < draws; i++) {
      const t = picker.next("k", pool)!;
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    // A shuffle bag guarantees near-equal counts: each topic ~1000 ±1 bag.
    for (const t of pool) expect(Math.abs((counts.get(t) ?? 0) - draws / pool.length)).toBeLessThanOrEqual(1);
  });
});
