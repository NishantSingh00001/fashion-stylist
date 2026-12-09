import { SUBTYPES } from "../../src/engine/index.ts";
import type { Subtype } from "../../src/engine/index.ts";

/**
 * Reads the basic facts about a clothing item from a product page's HTML: name, brand, colour,
 * and a best guess at the garment type. Only text is kept. Product images are never copied.
 */

export interface ProductGuess {
  name: string | null;
  brand: string | null;
  subtype: Subtype | null;
  color: string | null;
  colorName: string | null;
}

/** Most specific phrases first, so "denim jacket" wins over "denim" and "t-shirt" over "shirt". */
const SUBTYPE_WORDS: [RegExp, Subtype][] = [
  [/\b(oxford|brogue)s? shoes?\b|\bbrogues?\b/, "oxfords"],
  [/\bderb(y|ies)\b/, "derbies"],
  [/\bloafers?\b|\bmoccasins?\b/, "loafers"],
  [/\b(chelsea )?boots?\b/, "boots"],
  [/\bsandals?\b|\bsliders?\b|\bflip[ -]?flops?\b/, "sandals"],
  [/\brunning shoes?\b|\bsports? shoes?\b|\btraining shoes?\b/, "running_shoes"],
  [/\bsneakers?\b|\btrainers?\b|\bcasual shoes?\b|\bcanvas shoes?\b/, "sneakers"],
  [/\bdenim jacket\b|\btrucker jacket\b/, "denim_jacket"],
  [/\bleather jacket\b|\bbiker jacket\b/, "leather_jacket"],
  [/\bbomber\b/, "bomber"],
  [/\bsuit jacket\b|\bsuit\b/, "suit_jacket"],
  [/\bblazer\b/, "blazer"],
  [/\bovercoat\b|\btrench\b|\bcoat\b/, "coat"],
  [/\bcardigan\b/, "cardigan"],
  [/\bovershirt\b|\bshacket\b|\bshirt jacket\b/, "overshirt"],
  [/\bhoodie\b|\bhooded\b/, "hoodie"],
  [/\bsweatshirt\b|\bsweater\b|\bjumper\b|\bpullover\b|\bknit\b/, "sweater"],
  [/\bhenley\b/, "henley"],
  [/\bpolo\b/, "polo"],
  [/\btank\b|\bvest\b|\bsleeveless\b/, "tank"],
  [/\bt-?shirt\b|\btee\b/, "tshirt"],
  [/\boxford shirt\b/, "oxford_shirt"],
  [/\b(dress|formal) shirt\b/, "dress_shirt"],
  [/\bshirt\b/, "shirt"],
  [/\bjeans\b|\bdenims?\b/, "jeans"],
  [/\bchinos?\b/, "chinos"],
  [/\bcargos?\b/, "cargo"],
  [/\bjoggers?\b|\btrack ?pants?\b|\bsweatpants\b/, "joggers"],
  [/\b(running|gym|training|sports?) shorts\b/, "training_shorts"],
  [/\bshorts\b/, "shorts"],
  [/\btrousers?\b|\bpants?\b|\bslacks\b/, "trousers"],
];

/** Longest names first, so "light blue" wins over "blue". */
const COLOR_WORDS: [string, string][] = ([
  ["light blue", "#bcd3ea"], ["sky blue", "#a9c8e6"], ["navy blue", "#1f2a44"], ["off white", "#efece4"], ["off-white", "#efece4"],
  ["dark green", "#2f4f3a"], ["bottle green", "#1f4a36"], ["olive green", "#5b6340"], ["dark grey", "#4a4d52"], ["light grey", "#b9bcc0"],
  ["black", "#1c1c1c"], ["white", "#f5f5f2"], ["ivory", "#ece4d4"], ["cream", "#ece4d4"], ["beige", "#d2bfa0"], ["khaki", "#b5a27a"],
  ["tan", "#b08d62"], ["camel", "#b0814f"], ["brown", "#5e3e2a"], ["charcoal", "#3a3d42"], ["grey", "#8e9093"], ["gray", "#8e9093"],
  ["navy", "#1f2a44"], ["indigo", "#2f4366"], ["denim", "#4a6786"], ["blue", "#3b5b8c"], ["olive", "#5b6340"], ["green", "#2f6b4f"],
  ["teal", "#2a6f73"], ["burgundy", "#6b2434"], ["maroon", "#5c1f2b"], ["wine", "#6b2434"], ["red", "#b3262e"], ["rust", "#a5512e"],
  ["orange", "#e07b39"], ["mustard", "#c99a2e"], ["yellow", "#e3c341"], ["pink", "#e8a5b5"], ["lavender", "#b9a7d6"], ["purple", "#5a3d7a"],
] as [string, string][]).sort((a, b) => b[0].length - a[0].length);

export function inferSubtype(text: string): Subtype | null {
  const t = text.toLowerCase();
  for (const [re, s] of SUBTYPE_WORDS) if (re.test(t) && SUBTYPES[s]) return s;
  return null;
}

export function inferColor(text: string): { name: string; hex: string } | null {
  const t = ` ${text.toLowerCase().replace(/[^a-z\s-]/g, " ")} `;
  for (const [name, hex] of COLOR_WORDS) if (t.includes(` ${name} `)) return { name, hex };
  return null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
function decode(s: string): string {
  return s
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
      const k = e.toLowerCase();
      if (ENTITIES[k]) return ENTITIES[k];
      if (k.startsWith("#x")) return String.fromCodePoint(parseInt(k.slice(2), 16) || 32);
      if (k.startsWith("#")) return String.fromCodePoint(Number(k.slice(1)) || 32);
      return m;
    })
    .replace(/\s+/g, " ")
    .trim();
}

const clean = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const s = decode(v.replace(/<[^>]*>/g, " ")).slice(0, max);
  return s.length ? s : null;
};

function meta(html: string, key: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, "i");
  const tag = re.exec(html)?.[0];
  if (!tag) return null;
  return clean(/content=["']([^"']*)["']/i.exec(tag)?.[1], 160);
}

/** Finds the first schema.org Product in the page's JSON-LD blocks, if any. */
function jsonLdProduct(html: string): Record<string, unknown> | null {
  const blocks = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  let seen = 0;
  for (const b of blocks) {
    if (++seen > 20) break;
    let data: unknown;
    try { data = JSON.parse(b[1]); } catch { continue; }
    const stack: unknown[] = [data];
    let steps = 0;
    while (stack.length && steps++ < 200) {
      const n = stack.pop();
      if (Array.isArray(n)) { stack.push(...n); continue; }
      if (!n || typeof n !== "object") continue;
      const o = n as Record<string, unknown>;
      const type = o["@type"];
      if (type === "Product" || (Array.isArray(type) && type.includes("Product"))) return o;
      if (o["@graph"]) stack.push(o["@graph"]);
    }
  }
  return null;
}

export function parseProductHtml(html: string): ProductGuess {
  const page = html.slice(0, 1_500_000);
  const p = jsonLdProduct(page);
  const brandRaw = p?.brand;
  const brand = clean(typeof brandRaw === "object" && brandRaw ? (brandRaw as Record<string, unknown>).name : brandRaw, 60);
  const name =
    clean(p?.name, 120) ?? meta(page, "og:title") ?? meta(page, "twitter:title") ?? clean(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(page)?.[1], 120);
  const desc = clean(p?.description, 400) ?? meta(page, "og:description") ?? meta(page, "description") ?? "";
  const colorField = clean(p?.color, 40) ?? "";

  const subtype = inferSubtype(`${name ?? ""} ${p?.category ?? ""}`) ?? inferSubtype(desc);
  const color = inferColor(colorField) ?? inferColor(name ?? "") ?? inferColor(desc);
  return { name, brand, subtype, color: color?.hex ?? null, colorName: color?.name ?? null };
}
