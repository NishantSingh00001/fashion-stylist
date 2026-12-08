import type { Garment } from "./types.ts";

/**
 * Classic, widely owned pieces used to complete an outfit when the closet is empty or missing
 * a slot. These are generic descriptions, not products. owned is always false.
 */
const c = (
  id: string, name: string, category: Garment["category"], subtype: Garment["subtype"],
  color: string, fit: Garment["fit"] = "regular", pattern: Garment["pattern"] = "solid",
): Garment => ({ id: `cat-${id}`, name, category, subtype, color, fit, pattern, owned: false });

export const CATALOG: readonly Garment[] = [
  // tops
  c("white-tee", "White tee", "top", "tshirt", "#f5f5f2"),
  c("black-tee", "Black tee", "top", "tshirt", "#1c1c1c"),
  c("navy-tee", "Navy tee", "top", "tshirt", "#1f2a44"),
  c("grey-tee", "Heather grey tee", "top", "tshirt", "#9a9a9a"),
  c("white-oxford", "White oxford shirt", "top", "oxford_shirt", "#f7f7f5"),
  c("blue-oxford", "Light blue oxford shirt", "top", "oxford_shirt", "#bcd3ea"),
  c("white-dress", "White dress shirt", "top", "dress_shirt", "#fbfbfb"),
  c("navy-polo", "Navy polo", "top", "polo", "#22304f"),
  c("grey-knit", "Grey crewneck knit", "top", "sweater", "#7d7f82"),
  c("cream-knit", "Cream knit", "top", "sweater", "#ece4d4"),
  c("grey-hoodie", "Grey hoodie", "top", "hoodie", "#8e9093", "relaxed"),
  c("black-tank", "Black training tank", "top", "tank", "#1a1a1a"),
  // bottoms
  c("indigo-jeans", "Dark indigo jeans", "bottom", "jeans", "#26324f"),
  c("mid-jeans", "Mid blue jeans", "bottom", "jeans", "#5b7aa3"),
  c("black-jeans", "Black jeans", "bottom", "jeans", "#202020", "slim"),
  c("beige-chinos", "Beige chinos", "bottom", "chinos", "#c8b48f"),
  c("navy-chinos", "Navy chinos", "bottom", "chinos", "#26304a"),
  c("grey-trousers", "Grey wool trousers", "bottom", "trousers", "#6b6e72"),
  c("charcoal-trousers", "Charcoal trousers", "bottom", "trousers", "#3a3b3e"),
  c("black-joggers", "Black joggers", "bottom", "joggers", "#1e1e1e", "relaxed"),
  c("black-shorts", "Black training shorts", "bottom", "training_shorts", "#1b1b1b"),
  c("khaki-shorts", "Khaki shorts", "bottom", "shorts", "#b9a77f"),
  // outerwear
  c("navy-blazer", "Navy blazer", "outerwear", "blazer", "#1f2945"),
  c("charcoal-suit-jacket", "Charcoal suit jacket", "outerwear", "suit_jacket", "#36383c", "slim"),
  c("denim-jacket", "Light denim jacket", "outerwear", "denim_jacket", "#7d9bc0"),
  c("olive-overshirt", "Olive overshirt", "outerwear", "overshirt", "#4e5536"),
  c("black-bomber", "Black bomber", "outerwear", "bomber", "#1d1d1d"),
  c("camel-coat", "Camel coat", "outerwear", "coat", "#b08a5a"),
  // shoes
  c("white-sneakers", "White leather sneakers", "shoes", "sneakers", "#f2f2f0"),
  c("running", "Running shoes", "shoes", "running_shoes", "#3c3f44"),
  c("brown-loafers", "Brown loafers", "shoes", "loafers", "#5a3b24"),
  c("black-derbies", "Black derbies", "shoes", "derbies", "#151515"),
  c("black-oxfords", "Black oxfords", "shoes", "oxfords", "#121212"),
  c("chelsea-boots", "Brown chelsea boots", "shoes", "boots", "#4b3221"),
];
