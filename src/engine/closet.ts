import { deltaE, isHex } from "./color.ts";
import { SUBTYPES } from "./rules.ts";
import type { Category, Garment, Subtype } from "./types.ts";

/** Closet helpers: availability, validation, and similarity matching. */

export function isAvailable(g: Garment): boolean {
  return (g.availability ?? "available") === "available";
}

export function availableItems(closet: readonly Garment[]): Garment[] {
  return closet.filter((g) => g.owned && isAvailable(g));
}

const FITS = new Set(["slim", "regular", "relaxed", "oversized"]);
const PATTERNS = new Set(["solid", "texture", "stripe", "check", "print"]);
const AVAILABILITY = new Set(["available", "laundry", "tailoring", "lost"]);

/**
 * Validates untrusted garment data (from uploads, auto-tagging, or the client) before it reaches
 * the engine. Returns a list of problems; empty means valid.
 */
export function validateGarment(input: unknown): string[] {
  const errors: string[] = [];
  if (typeof input !== "object" || input === null) return ["not an object"];
  const g = input as Record<string, unknown>;
  if (typeof g.id !== "string" || g.id.length === 0 || g.id.length > 64) errors.push("id");
  if (typeof g.name !== "string" || g.name.length === 0 || g.name.length > 80) errors.push("name");
  const info = typeof g.subtype === "string" ? SUBTYPES[g.subtype as Subtype] : undefined;
  if (!info) errors.push("subtype");
  else if (g.category !== info.category) errors.push("category");
  if (typeof g.color !== "string" || !isHex(g.color)) errors.push("color");
  if (typeof g.fit !== "string" || !FITS.has(g.fit)) errors.push("fit");
  if (typeof g.pattern !== "string" || !PATTERNS.has(g.pattern)) errors.push("pattern");
  if (typeof g.owned !== "boolean") errors.push("owned");
  if (g.availability !== undefined && (typeof g.availability !== "string" || !AVAILABILITY.has(g.availability))) {
    errors.push("availability");
  }
  return errors;
}

export interface PieceQuery {
  category: Category;
  subtype?: Subtype;
  color?: string;
}

export interface ClosetMatch {
  garment: Garment;
  /** 0..1, where 1 is the same kind of piece in the same color. */
  similarity: number;
}

function subtypeSimilarity(a: Subtype, b: Subtype): number {
  if (a === b) return 1;
  if (SUBTYPES[a].family === SUBTYPES[b].family) return 0.6;
  return 0.25;
}

function colorSimilarity(a: string, b: string): number {
  const d = deltaE(a, b);
  if (d <= 8) return 1;
  if (d >= 40) return 0;
  return 1 - (d - 8) / 32;
}

export function similarity(q: PieceQuery, g: Garment): number {
  if (g.category !== q.category) return 0;
  const sub = q.subtype ? subtypeSimilarity(q.subtype, g.subtype) : 1;
  const col = q.color ? colorSimilarity(q.color, g.color) : 1;
  return Math.round((sub * 0.5 + col * 0.5) * 100) / 100;
}

export interface FindOptions {
  minSimilarity?: number;
  limit?: number;
  includeUnavailable?: boolean;
}

/** Closest owned pieces to a described piece, best first. */
export function findSimilar(q: PieceQuery, closet: readonly Garment[], opts: FindOptions = {}): ClosetMatch[] {
  const { minSimilarity = 0.55, limit = 3, includeUnavailable = false } = opts;
  return closet
    .filter((g) => g.owned && (includeUnavailable || isAvailable(g)))
    .map((garment) => ({ garment, similarity: similarity(q, garment) }))
    .filter((m) => m.similarity >= minSimilarity)
    .sort((a, b) => b.similarity - a.similarity || a.garment.id.localeCompare(b.garment.id))
    .slice(0, limit);
}

export interface OutfitClosetMatch {
  matches: (ClosetMatch | null)[];
  ownedCount: number;
  total: number;
}

/**
 * "You already own 2 of these 3 pieces." Matches each described piece (for example from an
 * inspiration image) to a different closet item, best matches assigned first.
 */
export function matchOutfitToCloset(
  pieces: readonly PieceQuery[], closet: readonly Garment[], opts: FindOptions = {},
): OutfitClosetMatch {
  const candidates = pieces.map((q, i) =>
    findSimilar(q, closet, { ...opts, limit: 10 }).map((m) => ({ ...m, piece: i })),
  );
  const all = candidates.flat().sort((a, b) => b.similarity - a.similarity || a.piece - b.piece);
  const matches: (ClosetMatch | null)[] = pieces.map(() => null);
  const used = new Set<string>();
  for (const m of all) {
    if (matches[m.piece] || used.has(m.garment.id)) continue;
    matches[m.piece] = { garment: m.garment, similarity: m.similarity };
    used.add(m.garment.id);
  }
  return { matches, ownedCount: matches.filter(Boolean).length, total: pieces.length };
}
