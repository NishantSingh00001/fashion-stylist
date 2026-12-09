/** Core domain types for the rule-based styling engine. No runtime code here. */

export type Category = "top" | "bottom" | "outerwear" | "shoes";

export type Subtype =
  // tops
  | "tank" | "tshirt" | "henley" | "polo" | "shirt" | "oxford_shirt" | "dress_shirt" | "sweater" | "hoodie"
  // bottoms
  | "shorts" | "training_shorts" | "joggers" | "cargo" | "jeans" | "chinos" | "trousers"
  // outerwear
  | "overshirt" | "denim_jacket" | "bomber" | "leather_jacket" | "cardigan" | "blazer" | "suit_jacket" | "coat"
  // shoes
  | "sandals" | "running_shoes" | "sneakers" | "boots" | "loafers" | "derbies" | "oxfords";

export type Fit = "slim" | "regular" | "relaxed" | "oversized";
export type Pattern = "solid" | "texture" | "stripe" | "check" | "print";
export type Availability = "available" | "laundry" | "tailoring" | "lost";

export interface Garment {
  id: string;
  name: string;
  category: Category;
  subtype: Subtype;
  /** Dominant color as #rrggbb. */
  color: string;
  pattern: Pattern;
  fit: Fit;
  /** True when the item is in the user's closet, false for catalog suggestions. */
  owned: boolean;
  /** Defaults to "available" when omitted. */
  availability?: Availability;
  imageUrl?: string;
  /** Product page the piece was imported from, https only. */
  sourceUrl?: string;
}

export type Build = "slim" | "athletic" | "average" | "broad" | "curvy" | "plus";
export type Undertone = "warm" | "cool" | "neutral";
export type SkinDepth = "light" | "medium" | "deep";
export type Archetype = "minimalist" | "streetwear" | "preppy" | "smart" | "relaxed";

export interface Profile {
  heightCm: number;
  build: Build;
  skin?: { undertone: Undertone; depth: SkinDepth };
  archetype?: Archetype;
}

export type OccasionId =
  | "casual" | "brunch" | "travel" | "date" | "party" | "work" | "interview" | "wedding_guest" | "gym";

export interface Context {
  occasion: OccasionId;
  /** Optional current temperature in Celsius for weather-aware scoring. */
  temperatureC?: number;
}

export interface Outfit {
  top: Garment;
  bottom: Garment;
  shoes: Garment;
  outerwear?: Garment;
}

export type ReasonCode =
  // occasion
  | "occasion_fit" | "too_casual" | "too_formal" | "not_gym_wear" | "sportswear_out_of_place"
  // color
  | "neutral_palette" | "single_accent" | "tonal_harmony" | "analogous_harmony" | "complementary_pop"
  | "color_clash" | "too_many_accents" | "monochrome_column"
  // fit and body
  | "balanced_silhouette" | "double_volume" | "build_flattering" | "build_unflattering"
  | "height_elongating" | "height_cutting"
  // cohesion
  | "formality_mix" | "formality_clash" | "pattern_anchor" | "competing_patterns" | "shoe_mismatch"
  | "denim_shade_match"
  // skin
  | "skin_tone_match" | "skin_tone_soft" | "skin_washout"
  // weather and style
  | "weather_fit" | "too_warm" | "too_cold" | "archetype_match";

export interface Reason {
  code: ReasonCode;
  /** Positive helps, negative hurts. Roughly the change on a 0..1 sub-score. */
  impact: number;
  /** Plain detail used by the narrator, for example which piece or which rule. */
  detail?: string;
}

export interface ScoreBreakdown {
  occasion: number;
  color: number;
  fit: number;
  cohesion: number;
  skin: number;
  weather: number;
}

export interface ScoredOutfit {
  outfit: Outfit;
  /** 0..100 styling quality, independent of ownership. */
  score: number;
  breakdown: ScoreBreakdown;
  /** 1 (athleisure) .. 5 (formal), drives the casual to formal meter. */
  formality: number;
  /** 0 (safe) .. 1 (bold), drives the safe to bold meter. */
  boldness: number;
  reasons: Reason[];
  /** How many pieces come from the user's closet. */
  ownedCount: number;
}
