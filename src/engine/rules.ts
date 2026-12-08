import type { Archetype, Category, OccasionId, Subtype } from "./types.ts";

/**
 * Stylist knowledge as data. Tune numbers here, not in the scoring code.
 * Formality: 1 athleisure, 2 casual, 3 smart casual, 4 business, 5 formal.
 * Warmth: rough insulation units, summed across top, bottom, and outerwear.
 */

export type Family =
  | "knit_top" | "woven_top" | "warm_top"
  | "denim" | "tailored_bottom" | "casual_bottom"
  | "casual_outer" | "tailored_outer"
  | "casual_shoes" | "smart_shoes";

export interface SubtypeInfo {
  category: Category;
  formality: number;
  warmth: number;
  family: Family;
}

export const SUBTYPES: Record<Subtype, SubtypeInfo> = {
  tank: { category: "top", formality: 1, warmth: 0, family: "knit_top" },
  tshirt: { category: "top", formality: 2, warmth: 1, family: "knit_top" },
  henley: { category: "top", formality: 2.5, warmth: 1.5, family: "knit_top" },
  polo: { category: "top", formality: 3, warmth: 1, family: "knit_top" },
  shirt: { category: "top", formality: 3, warmth: 1.5, family: "woven_top" },
  oxford_shirt: { category: "top", formality: 3.5, warmth: 1.5, family: "woven_top" },
  dress_shirt: { category: "top", formality: 4.5, warmth: 1.5, family: "woven_top" },
  sweater: { category: "top", formality: 3, warmth: 3, family: "warm_top" },
  hoodie: { category: "top", formality: 1.5, warmth: 3, family: "warm_top" },

  shorts: { category: "bottom", formality: 1.5, warmth: 0, family: "casual_bottom" },
  training_shorts: { category: "bottom", formality: 1, warmth: 0, family: "casual_bottom" },
  joggers: { category: "bottom", formality: 1, warmth: 1.5, family: "casual_bottom" },
  cargo: { category: "bottom", formality: 2, warmth: 1.5, family: "casual_bottom" },
  jeans: { category: "bottom", formality: 2.5, warmth: 1.5, family: "denim" },
  chinos: { category: "bottom", formality: 3, warmth: 1.5, family: "tailored_bottom" },
  trousers: { category: "bottom", formality: 4.5, warmth: 1.5, family: "tailored_bottom" },

  overshirt: { category: "outerwear", formality: 2.5, warmth: 1.5, family: "casual_outer" },
  denim_jacket: { category: "outerwear", formality: 2, warmth: 2, family: "casual_outer" },
  bomber: { category: "outerwear", formality: 2, warmth: 2.5, family: "casual_outer" },
  leather_jacket: { category: "outerwear", formality: 2.5, warmth: 2.5, family: "casual_outer" },
  cardigan: { category: "outerwear", formality: 3, warmth: 2, family: "casual_outer" },
  blazer: { category: "outerwear", formality: 4, warmth: 2, family: "tailored_outer" },
  suit_jacket: { category: "outerwear", formality: 5, warmth: 2, family: "tailored_outer" },
  coat: { category: "outerwear", formality: 4, warmth: 4, family: "tailored_outer" },

  sandals: { category: "shoes", formality: 1, warmth: 0, family: "casual_shoes" },
  running_shoes: { category: "shoes", formality: 1, warmth: 0, family: "casual_shoes" },
  sneakers: { category: "shoes", formality: 2.5, warmth: 0, family: "casual_shoes" },
  boots: { category: "shoes", formality: 3, warmth: 0, family: "smart_shoes" },
  loafers: { category: "shoes", formality: 3.5, warmth: 0, family: "smart_shoes" },
  derbies: { category: "shoes", formality: 4, warmth: 0, family: "smart_shoes" },
  oxfords: { category: "shoes", formality: 5, warmth: 0, family: "smart_shoes" },
};

export interface OccasionInfo {
  label: string;
  /** Inclusive target formality band for the whole outfit. */
  formality: [number, number];
  /** When set, every piece must be one of these subtypes. */
  allowOnly?: Subtype[];
  /** Training pieces (running shoes, gym shorts, tanks) look right here. */
  allowsSportswear?: boolean;
}

export const OCCASIONS: Record<OccasionId, OccasionInfo> = {
  casual: { label: "Casual day out", formality: [1.5, 3] },
  brunch: { label: "Brunch", formality: [2, 3.5] },
  travel: { label: "Travel", formality: [1.5, 2.8], allowsSportswear: true },
  date: { label: "Date night", formality: [2.5, 4] },
  party: { label: "Party", formality: [2, 3.8] },
  work: { label: "Office", formality: [3, 4.2] },
  interview: { label: "Interview", formality: [3.6, 5] },
  wedding_guest: { label: "Wedding guest", formality: [3.8, 5] },
  gym: {
    label: "Gym",
    formality: [1, 2],
    allowOnly: ["tank", "tshirt", "hoodie", "shorts", "training_shorts", "joggers", "running_shoes", "sneakers"],
    allowsSportswear: true,
  },
};

/** Performance pieces that belong at the gym, not at brunch. */
export const SPORTSWEAR: Subtype[] = ["tank", "training_shorts", "running_shoes"];

/** Weight of each slot when averaging outfit formality. */
export const FORMALITY_WEIGHTS: Record<Category, number> = {
  top: 0.3,
  bottom: 0.3,
  shoes: 0.25,
  outerwear: 0.3,
};

/** Comfortable total warmth band by temperature, checked top to bottom. */
export const WARMTH_BANDS: { minTempC: number; warmth: [number, number] }[] = [
  { minTempC: 30, warmth: [0, 2.5] },
  { minTempC: 22, warmth: [1.5, 3.5] },
  { minTempC: 15, warmth: [3, 5] },
  { minTempC: 8, warmth: [4.5, 7] },
  { minTempC: -100, warmth: [6, 12] },
];

/** Pieces that lean into each style archetype, for a small affinity bonus. */
export const ARCHETYPE_PIECES: Record<Archetype, Subtype[]> = {
  minimalist: ["tshirt", "sweater", "trousers", "chinos", "sneakers", "coat", "overshirt"],
  streetwear: ["hoodie", "tshirt", "cargo", "joggers", "sneakers", "bomber", "denim_jacket"],
  preppy: ["polo", "oxford_shirt", "chinos", "loafers", "cardigan", "blazer", "sweater"],
  smart: ["dress_shirt", "oxford_shirt", "trousers", "blazer", "derbies", "loafers", "coat"],
  relaxed: ["tshirt", "henley", "shirt", "jeans", "shorts", "sneakers", "overshirt", "sandals"],
};

/** Shoe and garment pairings that read as mistakes regardless of overall formality. */
export const SHOE_CONFLICTS: { shoes: Subtype; with: Subtype[] }[] = [
  { shoes: "running_shoes", with: ["trousers", "chinos", "blazer", "suit_jacket", "dress_shirt", "coat"] },
  { shoes: "sandals", with: ["trousers", "blazer", "suit_jacket", "dress_shirt", "coat", "sweater"] },
  { shoes: "oxfords", with: ["shorts", "training_shorts", "joggers", "cargo", "hoodie", "tank"] },
  { shoes: "derbies", with: ["shorts", "training_shorts", "joggers", "hoodie", "tank"] },
  { shoes: "loafers", with: ["training_shorts", "joggers", "hoodie", "tank"] },
  { shoes: "boots", with: ["shorts", "training_shorts", "tank"] },
];

export const SHORT_HEIGHT_CM = 165;
export const TALL_HEIGHT_CM = 185;

/** Final score weights. Must sum to 1. */
export const SCORE_WEIGHTS = {
  occasion: 0.3,
  color: 0.2,
  fit: 0.2,
  cohesion: 0.14,
  skin: 0.08,
  weather: 0.08,
} as const;

/** Ranking bonus (in score points) per closet piece, so owned items win near-ties. */
export const OWNED_BONUS_POINTS = 4;
