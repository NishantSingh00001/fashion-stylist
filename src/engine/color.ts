/** Color math and fashion color classification. Deterministic and dependency free. */

export interface RGB { r: number; g: number; b: number }
export interface HSL { h: number; s: number; l: number }

const HEX_RE = /^#?([0-9a-f]{6})$/i;

export function isHex(value: string): boolean {
  return HEX_RE.test(value);
}

export function hexToRgb(hex: string): RGB {
  const m = HEX_RE.exec(hex);
  if (!m) throw new Error(`invalid color: ${hex}`);
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

export function hexToHsl(hex: string): HSL {
  return rgbToHsl(hexToRgb(hex));
}

function toLab({ r, g, b }: RGB): [number, number, number] {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const R = lin(r), G = lin(g), B = lin(b);
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIE76 delta E. Under ~10 reads as the same color, over ~25 clearly different. */
export function deltaE(a: string, b: string): number {
  const [l1, a1, b1] = toLab(hexToRgb(a));
  const [l2, a2, b2] = toLab(hexToRgb(b));
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** Smallest angle between two hues, 0..180. */
export function hueDistance(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

export type NeutralKind = "achromatic" | "navy" | "denim" | "earth" | "olive";

/**
 * Fashion neutrals: colors that pair with almost anything. Broader than the color-wheel
 * definition because navy, denim, khaki, brown, and olive behave as neutrals in clothing.
 */
export function neutralKind(hex: string): NeutralKind | null {
  const { h, s, l } = hexToHsl(hex);
  if (s < 0.12 || l < 0.15 || l > 0.93) return "achromatic";
  if (h >= 195 && h <= 240) {
    if (l < 0.35) return "navy";
    if (s < 0.6 || l > 0.75) return "denim";
  }
  if (h >= 18 && h < 50 && s < 0.65 && l >= 0.15 && l <= 0.88) return "earth";
  if (h >= 50 && h <= 100 && s < 0.5 && l < 0.5) return "olive";
  return null;
}

export function isNeutral(hex: string): boolean {
  return neutralKind(hex) !== null;
}

export type Harmony = "tonal" | "analogous" | "complementary" | "triadic" | "awkward";

/** Relationship between two accent (non-neutral) colors. */
export function harmonyBetween(a: string, b: string): Harmony {
  const ha = hexToHsl(a), hb = hexToHsl(b);
  const d = hueDistance(ha.h, hb.h);
  if (d < 15) return "tonal";
  if (d <= 45) return "analogous";
  if (d >= 150) return "complementary";
  if (d >= 105 && d <= 135) return "triadic";
  // In-between hues usually clash, unless one side is muted enough to read as soft.
  return Math.min(ha.s, hb.s) < 0.3 ? "analogous" : "awkward";
}

/** Warm hues sit in red, orange, yellow, and olive territory. */
export function isWarmHue(h: number): boolean {
  return h < 75 || h >= 345;
}

export function isCoolHue(h: number): boolean {
  return h >= 165 && h < 330;
}
