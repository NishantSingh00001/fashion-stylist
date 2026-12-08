import {
  deltaE, harmonyBetween, hexToHsl, isCoolHue, isNeutral, isWarmHue, neutralKind,
} from "./color.ts";
import {
  ARCHETYPE_PIECES, FORMALITY_WEIGHTS, OCCASIONS, SCORE_WEIGHTS, SHOE_CONFLICTS,
  SHORT_HEIGHT_CM, SPORTSWEAR, SUBTYPES, TALL_HEIGHT_CM, WARMTH_BANDS,
} from "./rules.ts";
import type { Context, Garment, Outfit, Profile, Reason, ScoredOutfit } from "./types.ts";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const round = (n: number, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp;

export function piecesOf(o: Outfit): Garment[] {
  return o.outerwear ? [o.top, o.bottom, o.shoes, o.outerwear] : [o.top, o.bottom, o.shoes];
}

/** Weighted outfit formality on the 1..5 scale. */
export function outfitFormality(o: Outfit): number {
  let sum = 0, w = 0;
  for (const g of piecesOf(o)) {
    const weight = FORMALITY_WEIGHTS[g.category];
    sum += SUBTYPES[g.subtype].formality * weight;
    w += weight;
  }
  return sum / w;
}

// ---------- occasion ----------

function scoreOccasion(o: Outfit, ctx: Context, reasons: Reason[]): number {
  const occ = OCCASIONS[ctx.occasion];
  if (occ.allowOnly) {
    const bad = piecesOf(o).find((g) => !occ.allowOnly!.includes(g.subtype));
    if (bad) {
      reasons.push({ code: "not_gym_wear", impact: -1, detail: bad.name });
      return 0;
    }
  }
  const f = outfitFormality(o);
  const [lo, hi] = occ.formality;
  let s: number;
  if (f >= lo && f <= hi) {
    // Full marks at the center of the band, slightly less at its edges.
    const mid = (lo + hi) / 2, half = (hi - lo) / 2 || 1;
    s = 1 - 0.12 * (Math.abs(f - mid) / half);
    reasons.push({ code: "occasion_fit", impact: 0.3, detail: occ.label });
  } else {
    const dist = f < lo ? lo - f : f - hi;
    s = clamp01(0.88 - dist * 0.7);
    reasons.push({ code: f < lo ? "too_casual" : "too_formal", impact: round(s - 1), detail: occ.label });
  }
  if (!occ.allowsSportswear) {
    const sport = piecesOf(o).find((g) => SPORTSWEAR.includes(g.subtype));
    if (sport) {
      s *= 0.5;
      reasons.push({ code: "sportswear_out_of_place", impact: -0.5, detail: sport.name });
    }
  }
  return s;
}

// ---------- color ----------

function scoreColor(o: Outfit, reasons: Reason[]): number {
  const pieces = piecesOf(o);
  const accents = pieces.filter((g) => !isNeutral(g.color));

  // Monochrome column: top and bottom share a hue family (neutral or not) with visible depth.
  const t = hexToHsl(o.top.color), b = hexToHsl(o.bottom.color);
  const sameFamily =
    (neutralKind(o.top.color) !== null && neutralKind(o.top.color) === neutralKind(o.bottom.color) &&
      neutralKind(o.top.color) !== "denim") ||
    (!isNeutral(o.top.color) && !isNeutral(o.bottom.color) && harmonyBetween(o.top.color, o.bottom.color) === "tonal");

  let s: number;
  if (accents.length === 0) {
    s = 0.85;
    reasons.push({ code: "neutral_palette", impact: 0.1 });
  } else if (accents.length === 1) {
    s = 1;
    reasons.push({ code: "single_accent", impact: 0.2, detail: accents[0].name });
  } else if (accents.length === 2) {
    const h = harmonyBetween(accents[0].color, accents[1].color);
    const detail = `${accents[0].name} and ${accents[1].name}`;
    if (h === "tonal") { s = 0.92; reasons.push({ code: "tonal_harmony", impact: 0.15, detail }); }
    else if (h === "analogous") { s = 0.9; reasons.push({ code: "analogous_harmony", impact: 0.12, detail }); }
    else if (h === "complementary" || h === "triadic") { s = 0.78; reasons.push({ code: "complementary_pop", impact: 0.05, detail }); }
    else { s = 0.4; reasons.push({ code: "color_clash", impact: -0.5, detail }); }
  } else {
    s = 0.4;
    reasons.push({ code: "too_many_accents", impact: -0.5, detail: `${accents.length} accent colors` });
  }

  if (sameFamily && Math.abs(t.l - b.l) >= 0.05) {
    s = Math.min(1, s + 0.05);
    reasons.push({ code: "monochrome_column", impact: 0.05 });
  }
  return s;
}

// ---------- fit, body type, height ----------

const isVolume = (g?: Garment) => !!g && (g.fit === "oversized" || g.fit === "relaxed");

function scoreFit(o: Outfit, p: Profile, reasons: Reason[]): number {
  let s = 0.8;
  const add = (delta: number, code: Reason["code"], detail?: string) => {
    s += delta;
    reasons.push({ code, impact: delta, detail });
  };

  // Silhouette balance: volume on top wants a cleaner bottom, and the reverse.
  const topVol = o.top.fit === "oversized" || o.outerwear?.fit === "oversized";
  const bottomVol = isVolume(o.bottom);
  if (topVol && bottomVol) {
    add(p.archetype === "streetwear" ? -0.05 : -0.25, "double_volume");
  } else if (topVol !== bottomVol) {
    add(0.05, "balanced_silhouette");
  }

  const topDark = hexToHsl(o.top.color).l < 0.35;
  switch (p.build) {
    case "slim":
      if (o.top.fit === "oversized") add(-0.1, "build_unflattering", "oversized tops can swamp a slim frame");
      if (o.outerwear) add(0.1, "build_flattering", "a layer adds structure to a slim frame");
      if (o.top.pattern === "stripe") add(0.05, "build_flattering", "stripes add width");
      break;
    case "athletic":
      if (o.top.fit === "slim" || o.top.fit === "regular") add(0.1, "build_flattering", "a closer fit shows your shape");
      if (o.top.fit === "oversized") add(-0.05, "build_unflattering", "oversized hides an athletic frame");
      break;
    case "average":
      if (o.top.fit === "regular" && o.bottom.fit === "regular") add(0.05, "build_flattering", "regular fits keep proportions clean");
      break;
    case "broad":
      if (o.top.fit === "slim") add(-0.1, "build_unflattering", "slim tops strain across broad shoulders");
      if (o.top.pattern === "stripe") add(-0.1, "build_unflattering", "stripes widen the upper body");
      if (o.bottom.fit === "slim") add(-0.1, "build_unflattering", "slim bottoms make the frame top heavy");
      if (topDark) add(0.05, "build_flattering", "a darker top balances broad shoulders");
      break;
    case "curvy":
      if ((o.top.fit === "slim" || o.top.fit === "regular") && (o.bottom.fit === "regular" || o.bottom.fit === "relaxed")) {
        add(0.1, "build_flattering", "a fitted top with an easy bottom balances curves");
      }
      break;
    case "plus":
      if (o.top.fit === "regular") add(0.08, "build_flattering", "a regular fit skims without clinging");
      if (o.top.fit === "slim" || o.top.fit === "oversized") add(-0.1, "build_unflattering", "too tight or too big adds visual bulk");
      if (o.top.pattern === "print") add(-0.05, "build_unflattering", "large prints add visual weight");
      if (Math.abs(hexToHsl(o.top.color).l - hexToHsl(o.bottom.color).l) < 0.25) {
        add(0.08, "build_flattering", "a tonal column creates a long line");
      }
      break;
  }

  const contrast = Math.abs(hexToHsl(o.top.color).l - hexToHsl(o.bottom.color).l);
  if (p.heightCm < SHORT_HEIGHT_CM) {
    if (contrast < 0.25) add(0.1, "height_elongating", "low contrast between top and bottom adds height");
    else if (contrast > 0.5) add(-0.1, "height_cutting", "strong contrast at the waist shortens the frame");
    if (o.top.fit === "oversized") add(-0.08, "height_cutting", "oversized tops shorten the frame");
  } else if (p.heightCm > TALL_HEIGHT_CM && o.outerwear) {
    add(0.05, "build_flattering", "layers break up a tall frame nicely");
  }

  return clamp01(s);
}

// ---------- cohesion ----------

function scoreCohesion(o: Outfit, reasons: Reason[]): number {
  const pieces = piecesOf(o);
  const f = pieces.map((g) => SUBTYPES[g.subtype].formality);
  const spread = Math.max(...f) - Math.min(...f);
  let s: number;
  if (spread <= 1.5) s = 1;
  else if (spread <= 2.5) { s = 0.85; reasons.push({ code: "formality_mix", impact: 0.05 }); }
  else if (spread <= 3) { s = 0.5; reasons.push({ code: "formality_clash", impact: -0.5 }); }
  else { s = 0.2; reasons.push({ code: "formality_clash", impact: -0.8 }); }

  const patterned = pieces.filter((g) => g.pattern === "stripe" || g.pattern === "check" || g.pattern === "print");
  if (patterned.length === 1) reasons.push({ code: "pattern_anchor", impact: 0.05, detail: patterned[0].name });
  if (patterned.length >= 2) {
    s -= 0.35;
    reasons.push({ code: "competing_patterns", impact: -0.35, detail: patterned.map((g) => g.name).join(" and ") });
  }

  const subs = new Set(pieces.map((g) => g.subtype));
  for (const rule of SHOE_CONFLICTS) {
    if (o.shoes.subtype !== rule.shoes) continue;
    const hit = rule.with.find((x) => subs.has(x));
    if (hit) {
      s -= 0.3;
      reasons.push({ code: "shoe_mismatch", impact: -0.3, detail: `${o.shoes.name} with ${hit.replace("_", " ")}` });
      break;
    }
  }

  const denim = pieces.filter((g) => g.subtype === "jeans" || g.subtype === "denim_jacket");
  if (denim.length === 2 && deltaE(denim[0].color, denim[1].color) < 8) {
    s -= 0.15;
    reasons.push({ code: "denim_shade_match", impact: -0.15 });
  }
  return clamp01(s);
}

// ---------- skin tone ----------

const SKIN_LIGHTNESS = { light: 0.82, medium: 0.6, deep: 0.35 } as const;

function scoreSkin(o: Outfit, p: Profile, reasons: Reason[]): number {
  if (!p.skin) return 0.8;
  const near = o.top; // the color closest to the face
  const { h, l } = hexToHsl(near.color);
  const kind = neutralKind(near.color);

  if (kind === "earth" && Math.abs(l - SKIN_LIGHTNESS[p.skin.depth]) < 0.1) {
    reasons.push({ code: "skin_washout", impact: -0.3, detail: near.name });
    return 0.5;
  }
  if (kind) return 0.85;

  if (p.skin.undertone === "neutral") {
    reasons.push({ code: "skin_tone_match", impact: 0.1, detail: near.name });
    return 0.95;
  }
  const flatters = p.skin.undertone === "warm" ? isWarmHue(h) : isCoolHue(h);
  const fights = p.skin.undertone === "warm" ? isCoolHue(h) : isWarmHue(h);
  if (flatters) { reasons.push({ code: "skin_tone_match", impact: 0.15, detail: near.name }); return 1; }
  if (fights) { reasons.push({ code: "skin_tone_soft", impact: -0.2, detail: near.name }); return 0.6; }
  return 0.85;
}

// ---------- weather ----------

function scoreWeather(o: Outfit, ctx: Context, reasons: Reason[]): number {
  if (ctx.temperatureC === undefined) return 1;
  const band = WARMTH_BANDS.find((b) => ctx.temperatureC! >= b.minTempC)!;
  const total = [o.top, o.bottom, o.outerwear].reduce((n, g) => n + (g ? SUBTYPES[g.subtype].warmth : 0), 0);
  const [lo, hi] = band.warmth;
  let s = 1;
  if (total > hi) { s = clamp01(1 - (total - hi) * 0.35); reasons.push({ code: "too_warm", impact: round(s - 1) }); }
  else if (total < lo) { s = clamp01(1 - (lo - total) * 0.35); reasons.push({ code: "too_cold", impact: round(s - 1) }); }
  else reasons.push({ code: "weather_fit", impact: 0.1, detail: `${ctx.temperatureC} C` });
  if (o.shoes.subtype === "sandals" && ctx.temperatureC < 18) s = Math.min(s, 0.5);
  if (o.shoes.subtype === "boots" && ctx.temperatureC >= 28) {
    s = Math.min(s, 0.6);
    reasons.push({ code: "too_warm", impact: -0.4, detail: o.shoes.name });
  }
  return s;
}

// ---------- meters ----------

function boldnessOf(o: Outfit): number {
  const pieces = piecesOf(o);
  const accents = pieces.filter((g) => !isNeutral(g.color));
  const maxSat = Math.max(0, ...accents.map((g) => hexToHsl(g.color).s));
  const patterns = pieces.filter((g) => g.pattern !== "solid" && g.pattern !== "texture").length;
  const oversized = pieces.filter((g) => g.fit === "oversized").length;
  return round(clamp01(accents.length * 0.22 + maxSat * 0.25 + patterns * 0.15 + oversized * 0.08), 2);
}

/** Scores one outfit for a profile and context. Pure and deterministic. */
export function scoreOutfit(o: Outfit, profile: Profile, ctx: Context): ScoredOutfit {
  const reasons: Reason[] = [];
  const breakdown = {
    occasion: scoreOccasion(o, ctx, reasons),
    color: scoreColor(o, reasons),
    fit: scoreFit(o, profile, reasons),
    cohesion: scoreCohesion(o, reasons),
    skin: scoreSkin(o, profile, reasons),
    weather: scoreWeather(o, ctx, reasons),
  };

  let total =
    breakdown.occasion * SCORE_WEIGHTS.occasion +
    breakdown.color * SCORE_WEIGHTS.color +
    breakdown.fit * SCORE_WEIGHTS.fit +
    breakdown.cohesion * SCORE_WEIGHTS.cohesion +
    breakdown.skin * SCORE_WEIGHTS.skin +
    breakdown.weather * SCORE_WEIGHTS.weather;

  if (profile.archetype) {
    const liked = ARCHETYPE_PIECES[profile.archetype];
    const hits = piecesOf(o).filter((g) => liked.includes(g.subtype)).length;
    if (hits > 0) {
      total += Math.min(0.06, hits * 0.02);
      reasons.push({ code: "archetype_match", impact: 0.05, detail: profile.archetype });
    }
  }

  // A hard occasion miss (like dress shoes at the gym) caps the score.
  if (breakdown.occasion === 0) total = Math.min(total, 0.35);

  for (const k of Object.keys(breakdown) as (keyof typeof breakdown)[]) breakdown[k] = round(breakdown[k]);

  return {
    outfit: o,
    score: Math.round(clamp01(total) * 100),
    breakdown,
    formality: round(outfitFormality(o), 1),
    boldness: boldnessOf(o),
    reasons,
    ownedCount: piecesOf(o).filter((g) => g.owned).length,
  };
}
