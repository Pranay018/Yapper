export const MODES = ["quick-fire", "deep-research"] as const;
export type Mode = (typeof MODES)[number];

export const SPEAKING_MINUTES = [1, 2, 3, 5] as const;
export type SpeakingMinutes = (typeof SPEAKING_MINUTES)[number];

export const RESEARCH_MINUTES = [5, 10, 15, 20, 30] as const;
export type ResearchMinutes = (typeof RESEARCH_MINUTES)[number];

export interface Category {
  id: string;
  label: string;
  quickFire: string[];
  deepResearch: string[];
}

export interface TopicData {
  version: number;
  categories: Category[];
}

export interface Preferences {
  speakingMinutes: SpeakingMinutes;
  researchMinutes: ResearchMinutes;
  soundEnabled: boolean;
  mode: Mode;
  categoryId: string;
}
