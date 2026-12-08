import { OCCASIONS } from "./rules.ts";
import { piecesOf } from "./score.ts";
import type { Context, Reason, ReasonCode, ScoredOutfit } from "./types.ts";

/**
 * Plain-language explanations built from engine reasons. Works offline as the fallback,
 * and produces the structured payload an LLM may rephrase. The LLM never picks pieces.
 */

const TEMPLATES: Record<ReasonCode, (d?: string) => string> = {
  occasion_fit: (d) => `Right level of dressed up for ${d?.toLowerCase() ?? "the occasion"}.`,
  too_casual: (d) => `A little too relaxed for ${d?.toLowerCase() ?? "the occasion"}.`,
  too_formal: (d) => `A bit overdressed for ${d?.toLowerCase() ?? "the occasion"}.`,
  sportswear_out_of_place: (d) => `${d ?? "Training gear"} belongs at the gym, not here.`,
  not_gym_wear: (d) => `${d ?? "One piece"} is not made for training.`,
  neutral_palette: () => "An all-neutral palette that is easy to get right.",
  single_accent: (d) => `${d ?? "One piece"} is the single color pop, grounded by neutrals.`,
  tonal_harmony: (d) => `${d ?? "The colors"} are shades of one hue, which reads polished.`,
  analogous_harmony: (d) => `${d ?? "The colors"} sit next to each other on the color wheel, so they blend.`,
  complementary_pop: (d) => `${d ?? "The colors"} contrast on purpose for a bolder look.`,
  color_clash: (d) => `${d ?? "Two colors"} compete with each other.`,
  too_many_accents: () => "Too many colors fighting for attention.",
  monochrome_column: () => "Top and bottom in the same color family create one long line.",
  balanced_silhouette: () => "Volume in one place and a clean line in the other keeps the shape balanced.",
  double_volume: () => "Loose on top and bottom can swallow your frame.",
  build_flattering: (d) => capitalize(d ?? "The cut suits your build."),
  build_unflattering: (d) => capitalize(d ?? "The cut works against your build."),
  height_elongating: (d) => capitalize(d ?? "This adds height."),
  height_cutting: (d) => capitalize(d ?? "This shortens your frame."),
  formality_mix: () => "A deliberate dressy and casual mix.",
  formality_clash: () => "Pieces from very different dress codes.",
  pattern_anchor: (d) => `${d ?? "One patterned piece"} carries the interest while the rest stays calm.`,
  competing_patterns: (d) => `${d ?? "Two patterns"} compete with each other.`,
  shoe_mismatch: (d) => `${capitalize(d ?? "these shoes")} do not belong together.`,
  denim_shade_match: () => "Near-identical denim shades look accidental; contrast them clearly.",
  skin_tone_match: (d) => `${d ?? "The top"} flatters your skin tone.`,
  skin_tone_soft: (d) => `${d ?? "The top"} is not the most flattering shade near your face.`,
  skin_washout: (d) => `${d ?? "The top"} is close to your skin tone and may wash you out.`,
  weather_fit: () => "Right warmth for the weather.",
  too_warm: () => "Likely too warm for today.",
  too_cold: () => "Likely too light for today.",
  archetype_match: (d) => `Fits your ${d ?? "personal"} style.`,
};

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function reasonText(r: Reason): string {
  return TEMPLATES[r.code](r.detail);
}

/** Up to `max` lines: the strongest positives, plus the most serious caveat if any. */
export function explain(s: ScoredOutfit, max = 3): string[] {
  const positives = s.reasons.filter((r) => r.impact > 0).sort((a, b) => b.impact - a.impact);
  const worst = s.reasons.filter((r) => r.impact <= -0.1).sort((a, b) => a.impact - b.impact)[0];
  const lines = positives.slice(0, worst ? max - 1 : max).map(reasonText);
  if (worst) lines.push(reasonText(worst));
  return lines;
}

/** Compact, non-sensitive payload for the server-side LLM narrator. */
export function narrationPayload(s: ScoredOutfit, ctx: Context) {
  return {
    occasion: OCCASIONS[ctx.occasion].label,
    pieces: piecesOf(s.outfit).map((g) => ({ slot: g.category, name: g.name, owned: g.owned })),
    score: s.score,
    formality: s.formality,
    boldness: s.boldness,
    reasons: s.reasons.map((r) => ({ code: r.code, impact: r.impact, detail: r.detail ?? null })),
    instruction:
      "Explain why this outfit works in 2 short sentences using only these reasons. Do not add, remove, or swap pieces.",
  };
}
