import { CATALOG } from "./catalog.ts";
import { availableItems } from "./closet.ts";
import { harmonyBetween, isNeutral } from "./color.ts";
import { OCCASIONS, OWNED_BONUS_POINTS, SUBTYPES } from "./rules.ts";
import { scoreOutfit } from "./score.ts";
import type { Category, Context, Garment, Outfit, Profile, ScoredOutfit } from "./types.ts";

export interface RecommendInput {
  profile: Profile;
  context: Context;
  closet: readonly Garment[];
  /** A piece the user wants to style. It appears in every result. */
  anchor?: Garment;
  /** Number of outfits to return. Default 4. */
  count?: number;
  /** Fill missing slots with classic catalog pieces. Default true. */
  useCatalog?: boolean;
  /** Rank closet pieces above catalog pieces on near ties. Default true. */
  preferOwned?: boolean;
}

const SLOT_LIMIT = 8;
const OUTER_LIMIT = 6;

/** Cheap single-piece score used to prune each slot before full outfit scoring. */
function pieceAffinity(g: Garment, input: RecommendInput): number {
  const occ = OCCASIONS[input.context.occasion];
  if (occ.allowOnly && !occ.allowOnly.includes(g.subtype)) return -Infinity;
  const f = SUBTYPES[g.subtype].formality;
  const [lo, hi] = occ.formality;
  let s = 1 - (f < lo ? lo - f : f > hi ? f - hi : 0) * 0.5;

  const a = input.anchor;
  if (a) {
    if (isNeutral(a.color) || isNeutral(g.color)) s += isNeutral(a.color) && isNeutral(g.color) ? 0.2 : 0.15;
    else {
      const h = harmonyBetween(a.color, g.color);
      s += h === "tonal" || h === "analogous" ? 0.1 : h === "awkward" ? -0.3 : 0;
    }
    s -= Math.abs(SUBTYPES[a.subtype].formality - f) * 0.1;
  }
  if (g.owned && input.preferOwned !== false) s += 0.15;
  return s;
}

function topCandidates(items: Garment[], input: RecommendInput, limit: number): Garment[] {
  return items
    .map((g) => ({ g, s: pieceAffinity(g, input) }))
    .filter((x) => x.s > -Infinity)
    .sort((a, b) => b.s - a.s || a.g.id.localeCompare(b.g.id))
    .slice(0, limit)
    .map((x) => x.g);
}

function outfitKey(o: Outfit): string {
  return [o.top.id, o.bottom.id, o.shoes.id, o.outerwear?.id ?? "-"].join("|");
}

function differingSlots(a: Outfit, b: Outfit): number {
  let n = 0;
  if (a.top.id !== b.top.id) n++;
  if (a.bottom.id !== b.bottom.id) n++;
  if (a.shoes.id !== b.shoes.id) n++;
  if ((a.outerwear?.id ?? "") !== (b.outerwear?.id ?? "")) n++;
  return n;
}

/** All outfits worth considering, ranked best first. Exported for remix and tests. */
export function rankOutfits(input: RecommendInput): ScoredOutfit[] {
  const { anchor } = input;
  const pool = new Map<string, Garment>();
  for (const g of availableItems(input.closet)) pool.set(g.id, g);
  if (input.useCatalog !== false) for (const g of CATALOG) if (!pool.has(g.id)) pool.set(g.id, g);
  if (anchor) pool.delete(anchor.id);

  const bySlot: Record<Category, Garment[]> = { top: [], bottom: [], shoes: [], outerwear: [] };
  for (const g of pool.values()) bySlot[g.category].push(g);

  const pick = (cat: Category, limit: number): (Garment | undefined)[] =>
    anchor?.category === cat ? [anchor] : topCandidates(bySlot[cat], input, limit);

  const tops = pick("top", SLOT_LIMIT);
  const bottoms = pick("bottom", SLOT_LIMIT);
  const shoes = pick("shoes", SLOT_LIMIT);
  const outers: (Garment | undefined)[] =
    anchor?.category === "outerwear" ? [anchor] : [undefined, ...topCandidates(bySlot.outerwear, input, OUTER_LIMIT)];

  const preferOwned = input.preferOwned !== false;
  const ranked: { s: ScoredOutfit; rank: number; key: string }[] = [];
  for (const top of tops) for (const bottom of bottoms) for (const shoe of shoes) for (const outerwear of outers) {
    if (!top || !bottom || !shoe) continue;
    const outfit: Outfit = outerwear ? { top, bottom, shoes: shoe, outerwear } : { top, bottom, shoes: shoe };
    const s = scoreOutfit(outfit, input.profile, input.context);
    const ownedExtra = preferOwned ? (s.ownedCount - (anchor?.owned ? 1 : 0)) * OWNED_BONUS_POINTS : 0;
    ranked.push({ s, rank: s.score + ownedExtra, key: outfitKey(outfit) });
  }
  ranked.sort((a, b) => b.rank - a.rank || a.key.localeCompare(b.key));
  return ranked.map((r) => r.s);
}

/** True when the main garments (top or bottom, whichever is not the anchor) differ. */
function coreDiffers(a: Outfit, b: Outfit): boolean {
  return a.top.id !== b.top.id || a.bottom.id !== b.bottom.id;
}

/** Top outfits for the input, kept visually distinct from each other. */
export function recommendOutfits(input: RecommendInput): ScoredOutfit[] {
  const count = input.count ?? 4;
  const ranked = rankOutfits(input);
  const chosen: ScoredOutfit[] = [];
  // Strictest pass first: a new top or bottom plus another change. Relax only if needed.
  const passes: ((a: Outfit, b: Outfit) => boolean)[] = [
    (a, b) => coreDiffers(a, b) && differingSlots(a, b) >= 2,
    (a, b) => differingSlots(a, b) >= 2,
    (a, b) => differingSlots(a, b) >= 1,
  ];
  for (const ok of passes) {
    for (const s of ranked) {
      if (chosen.length >= count) break;
      if (chosen.includes(s)) continue;
      if (chosen.every((c) => ok(c.outfit, s.outfit))) chosen.push(s);
    }
  }
  return chosen;
}

function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * One confident outfit with no questions. Picks among the strongest few so repeat taps
 * on different days vary, while the same seed always returns the same look.
 */
export function surpriseMe(input: RecommendInput, seed: string): ScoredOutfit | null {
  const shortlist = recommendOutfits({ ...input, count: 5 });
  if (shortlist.length === 0) return null;
  const best = shortlist[0].score;
  const strong = shortlist.filter((s) => s.score >= best - 8);
  return strong[hashSeed(seed) % strong.length];
}
