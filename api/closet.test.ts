import { describe, expect, it } from "vitest";
import { buildGarment } from "./closet.ts";
import { HttpError } from "./_lib/http.ts";

describe("buildGarment", () => {
  it("derives category server-side and ignores client-supplied ids and ownership", () => {
    const g = buildGarment({ id: "evil", category: "shoes", owned: false, name: " Navy jeans ", subtype: "jeans", color: "#1F2A44" });
    expect(g.category).toBe("bottom");
    expect(g.color).toBe("#1f2a44");
    expect(g.name).toBe("Navy jeans");
    expect(g.id).not.toBe("evil");
    expect(g.owned).toBe(true);
  });
  it("rejects bad subtype, color and empty name", () => {
    for (const bad of [
      { name: "x", subtype: "spaceship", color: "#000000" },
      { name: "x", subtype: "jeans", color: "red" },
      { name: "  ", subtype: "jeans", color: "#000000" },
      null,
    ]) expect(() => buildGarment(bad)).toThrow(HttpError);
  });
  it("clamps overlong names", () => {
    expect(buildGarment({ name: "a".repeat(500), subtype: "tshirt", color: "#000000" }).name.length).toBe(80);
  });
});
