import { describe, expect, it } from "vitest";
import { deltaE, isNeutral, neutralKind } from "./color.ts";
import {
  CATALOG, explain, matchOutfitToCloset, narrationPayload, piecesOf, recommendOutfits, scoreOutfit,
  surpriseMe, validateGarment,
} from "./index.ts";
import type { Garment, Outfit, Profile } from "./types.ts";

const g = (id: string, over: Partial<Garment> & Pick<Garment, "category" | "subtype" | "color">): Garment => ({
  id, name: id, pattern: "solid", fit: "regular", owned: true, ...over,
});
const cat = (id: string) => CATALOG.find((x) => x.id === `cat-${id}`)!;
const avg: Profile = { heightCm: 175, build: "average" };

describe("color", () => {
  it("treats fashion neutrals as neutral", () => {
    expect(neutralKind("#ffffff")).toBe("achromatic");
    expect(neutralKind("#1f2a44")).toBe("navy");
    expect(neutralKind("#5b7aa3")).toBe("denim");
    expect(neutralKind("#c8b48f")).toBe("earth");
    expect(neutralKind("#4e5536")).toBe("olive");
    expect(isNeutral("#d62828")).toBe(false);
  });
  it("measures color distance", () => {
    expect(deltaE("#336699", "#336699")).toBe(0);
    expect(deltaE("#000000", "#ffffff")).toBeGreaterThan(90);
  });
});

describe("scoring rules", () => {
  const base: Outfit = { top: cat("white-tee"), bottom: cat("indigo-jeans"), shoes: cat("white-sneakers") };

  it("rewards a clean casual outfit for a casual occasion", () => {
    const s = scoreOutfit(base, avg, { occasion: "casual" });
    expect(s.score).toBeGreaterThan(80);
    expect(s.reasons.some((r) => r.code === "occasion_fit")).toBe(true);
  });

  it("flags a casual outfit as too relaxed for an interview", () => {
    const s = scoreOutfit(base, avg, { occasion: "interview" });
    expect(s.reasons.some((r) => r.code === "too_casual")).toBe(true);
    expect(s.score).toBeLessThan(scoreOutfit(base, avg, { occasion: "casual" }).score);
  });

  it("penalizes competing patterns", () => {
    const one = { ...base, top: g("st", { category: "top", subtype: "tshirt", color: "#1f2a44", pattern: "stripe" }) };
    const two = { ...one, bottom: g("ck", { category: "bottom", subtype: "chinos", color: "#c8b48f", pattern: "check" }) };
    expect(scoreOutfit(two, avg, { occasion: "casual" }).score).toBeLessThan(scoreOutfit(one, avg, { occasion: "casual" }).score);
  });

  it("penalizes running shoes with tailoring", () => {
    const o: Outfit = { top: cat("white-dress"), bottom: cat("grey-trousers"), shoes: cat("running") };
    expect(scoreOutfit(o, avg, { occasion: "work" }).reasons.some((r) => r.code === "shoe_mismatch")).toBe(true);
  });

  it("prefers tonal top and bottom for a shorter frame", () => {
    const short: Profile = { heightCm: 160, build: "average" };
    const tonal: Outfit = { top: cat("navy-tee"), bottom: cat("navy-chinos"), shoes: cat("white-sneakers") };
    const contrast: Outfit = { top: cat("white-tee"), bottom: cat("black-jeans"), shoes: cat("white-sneakers") };
    expect(scoreOutfit(tonal, short, { occasion: "casual" }).breakdown.fit)
      .toBeGreaterThan(scoreOutfit(contrast, short, { occasion: "casual" }).breakdown.fit);
  });

  it("is weather aware", () => {
    const coat: Outfit = { ...base, top: cat("grey-knit"), outerwear: cat("camel-coat") };
    expect(scoreOutfit(coat, avg, { occasion: "casual", temperatureC: 34 }).reasons.some((r) => r.code === "too_warm")).toBe(true);
    expect(scoreOutfit(coat, avg, { occasion: "casual", temperatureC: 4 }).reasons.some((r) => r.code === "weather_fit")).toBe(true);
  });

  it("matches top color to skin undertone", () => {
    const rust = { ...base, top: g("rust", { category: "top", subtype: "tshirt", color: "#b5482a" }) };
    const warm: Profile = { ...avg, skin: { undertone: "warm", depth: "medium" } };
    const cool: Profile = { ...avg, skin: { undertone: "cool", depth: "medium" } };
    expect(scoreOutfit(rust, warm, { occasion: "casual" }).breakdown.skin)
      .toBeGreaterThan(scoreOutfit(rust, cool, { occasion: "casual" }).breakdown.skin);
  });
});

describe("recommendations", () => {
  const closet: Garment[] = [
    g("my-rust-tee", { category: "top", subtype: "tshirt", color: "#b5482a" }),
    g("my-black-jeans", { category: "bottom", subtype: "jeans", color: "#202020", fit: "slim" }),
    g("my-white-sneakers", { category: "shoes", subtype: "sneakers", color: "#f4f4f4" }),
    g("my-blazer-in-wash", { category: "outerwear", subtype: "blazer", color: "#1f2945", availability: "laundry" }),
  ];
  const anchor = g("my-olive-cargo", { category: "bottom", subtype: "cargo", color: "#4e5536", fit: "relaxed" });

  it("keeps the anchor piece in every outfit", () => {
    const out = recommendOutfits({ profile: avg, context: { occasion: "casual" }, closet, anchor });
    expect(out.length).toBeGreaterThan(0);
    for (const s of out) expect(s.outfit.bottom.id).toBe(anchor.id);
  });

  it("never uses unavailable closet items", () => {
    const out = recommendOutfits({ profile: avg, context: { occasion: "work" }, closet, count: 6 });
    for (const s of out) expect(piecesOf(s.outfit).some((x) => x.id === "my-blazer-in-wash")).toBe(false);
  });

  it("prefers owned pieces over catalog equivalents", () => {
    const [best] = recommendOutfits({ profile: avg, context: { occasion: "casual" }, closet });
    expect(best.ownedCount).toBeGreaterThanOrEqual(2);
  });

  it("keeps gym outfits to training pieces only", () => {
    const out = recommendOutfits({ profile: avg, context: { occasion: "gym" }, closet: [] });
    const allowed = ["tank", "tshirt", "hoodie", "shorts", "training_shorts", "joggers", "running_shoes", "sneakers"];
    for (const s of out) for (const p of piecesOf(s.outfit)) expect(allowed).toContain(p.subtype);
  });

  it("dresses up for an interview", () => {
    const out = recommendOutfits({ profile: avg, context: { occasion: "interview" }, closet: [] });
    for (const s of out) expect(s.formality).toBeGreaterThanOrEqual(3.6);
  });

  it("returns distinct outfits", () => {
    const out = recommendOutfits({ profile: avg, context: { occasion: "date" }, closet: [], count: 4 });
    expect(out).toHaveLength(4);
    expect(new Set(out.map((s) => piecesOf(s.outfit).map((p) => p.id).join())).size).toBe(4);
  });

  it("is deterministic", () => {
    const input = { profile: avg, context: { occasion: "brunch" as const }, closet, anchor };
    expect(recommendOutfits(input)).toEqual(recommendOutfits(input));
  });

  it("surprise me is stable per seed", () => {
    const input = { profile: avg, context: { occasion: "casual" as const }, closet };
    const a = surpriseMe(input, "2026-12-09");
    expect(a).not.toBeNull();
    expect(surpriseMe(input, "2026-12-09")).toEqual(a);
  });

  it("explains outfits in plain language", () => {
    const [best] = recommendOutfits({ profile: avg, context: { occasion: "casual" }, closet });
    const lines = explain(best);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.join(" ")).not.toMatch(/—/);
    expect(narrationPayload(best, { occasion: "casual" }).pieces.length).toBeGreaterThanOrEqual(3);
  });
});

describe("closet matching", () => {
  const closet: Garment[] = [
    g("navy-tee", { category: "top", subtype: "tshirt", color: "#1f2a44" }),
    g("indigo-jeans", { category: "bottom", subtype: "jeans", color: "#26324f" }),
    g("red-hoodie", { category: "top", subtype: "hoodie", color: "#c62828" }),
  ];

  it("finds that you own 2 of 3 inspiration pieces", () => {
    const r = matchOutfitToCloset(
      [
        { category: "top", subtype: "tshirt", color: "#1c2640" },
        { category: "bottom", subtype: "jeans", color: "#2a3656" },
        { category: "shoes", subtype: "loafers", color: "#5a3b24" },
      ],
      closet,
    );
    expect(r.ownedCount).toBe(2);
    expect(r.matches[0]?.garment.id).toBe("navy-tee");
    expect(r.matches[2]).toBeNull();
  });

  it("does not match one closet item to two pieces", () => {
    const r = matchOutfitToCloset(
      [{ category: "top", color: "#1f2a44" }, { category: "top", color: "#1f2a44" }],
      closet,
    );
    expect(r.matches[0]?.garment.id).not.toBe(r.matches[1]?.garment.id);
  });

  it("rejects malformed garment data", () => {
    expect(validateGarment(closet[0])).toEqual([]);
    expect(validateGarment({ ...closet[0], category: "shoes" })).toContain("category");
    expect(validateGarment({ ...closet[0], color: "red;drop" })).toContain("color");
    expect(validateGarment(null)).toEqual(["not an object"]);
  });
});

describe("stylist sanity", () => {
  it("keeps training gear out of everyday outfits", () => {
    for (const occasion of ["casual", "brunch", "date", "party"] as const) {
      const out = recommendOutfits({ profile: avg, context: { occasion, temperatureC: 30 }, closet: [] });
      for (const s of out) for (const p of piecesOf(s.outfit)) expect(["tank", "training_shorts", "running_shoes"]).not.toContain(p.subtype);
    }
  });

  it("never pairs boots or dress shoes with shorts", () => {
    const out = recommendOutfits({ profile: avg, context: { occasion: "brunch", temperatureC: 32 }, closet: [], count: 6 });
    for (const s of out) {
      if (s.outfit.bottom.subtype === "shorts") expect(["boots", "derbies", "oxfords"]).not.toContain(s.outfit.shoes.subtype);
    }
  });

  it("varies the main garments across results", () => {
    const out = recommendOutfits({ profile: avg, context: { occasion: "date" }, closet: [], count: 3 });
    expect(new Set(out.map((s) => `${s.outfit.top.id}|${s.outfit.bottom.id}`)).size).toBe(3);
  });
});

describe("weather sanity", () => {
  it("skips boots in hot weather", () => {
    const out = recommendOutfits({ profile: avg, context: { occasion: "brunch", temperatureC: 32 }, closet: [] });
    for (const s of out) expect(s.outfit.shoes.subtype).not.toBe("boots");
  });
});
