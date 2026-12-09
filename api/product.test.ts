import { describe, expect, it } from "vitest";
import { inferColor, inferSubtype, parseProductHtml } from "./_lib/product.ts";
import { cleanSourceUrl } from "./closet.ts";

describe("inferSubtype", () => {
  const cases: [string, string | null][] = [
    ["Men Slim Fit Light Blue Oxford Shirt", "oxford_shirt"],
    ["Navy Denim Jacket", "denim_jacket"],
    ["Black Skinny Jeans", "jeans"],
    ["Polo T-shirt with Contrast Tipping", "polo"],
    ["Graphic Printed T-Shirt", "tshirt"],
    ["Crew-Neck Sweatshirt", "sweater"],
    ["Tan Suede Chelsea Boots", "boots"],
    ["Men Running Shoes", "running_shoes"],
    ["White Leather Sneakers", "sneakers"],
    ["Pleated Formal Trousers", "trousers"],
    ["Relaxed Cargo Pants", "cargo"],
    ["Single-Breasted Blazer", "blazer"],
    ["Ceramic mug", null],
  ];
  for (const [text, want] of cases) it(text, () => expect(inferSubtype(text)).toBe(want));
});

describe("inferColor", () => {
  it("prefers the longest colour name", () => expect(inferColor("Light Blue Oxford Shirt")?.name).toBe("light blue"));
  it("finds navy", () => expect(inferColor("Men Navy Chinos")?.hex).toBe("#1f2a44"));
  it("returns null with no colour", () => expect(inferColor("Classic Chinos")).toBeNull());
});

describe("parseProductHtml", () => {
  it("reads JSON-LD product data first", () => {
    const html = `<html><head><title>Shop</title>
      <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},
      {"@type":"Product","name":"Slim Fit Chinos","brand":{"@type":"Brand","name":"Acme"},"color":"Olive","image":"https://x/y.jpg"}]}</script></head></html>`;
    const g = parseProductHtml(html);
    expect(g).toMatchObject({ name: "Slim Fit Chinos", brand: "Acme", subtype: "chinos", colorName: "olive" });
    expect(JSON.stringify(g)).not.toContain("y.jpg");
  });
  it("falls back to Open Graph tags and decodes entities", () => {
    const html = `<meta property="og:title" content="Men&#39;s White Linen Shirt &amp; More">`;
    expect(parseProductHtml(html)).toMatchObject({ name: "Men's White Linen Shirt & More", subtype: "shirt", colorName: "white" });
  });
  it("survives broken JSON-LD and empty pages", () => {
    expect(parseProductHtml(`<script type="application/ld+json">{not json</script>`)).toMatchObject({ name: null, subtype: null });
  });
  it("strips markup from names", () => {
    expect(parseProductHtml(`<title><b>Grey</b> Hoodie</title>`).name).toBe("Grey Hoodie");
  });
});

describe("cleanSourceUrl", () => {
  it("keeps https links", () => expect(cleanSourceUrl("https://shop.example/p/1")).toBe("https://shop.example/p/1"));
  it("drops other schemes and credentials", () => {
    for (const bad of ["http://a.b", "javascript:alert(1)", "https://u:p@a.b/", "x".repeat(600), 5]) expect(cleanSourceUrl(bad)).toBeNull();
  });
});
