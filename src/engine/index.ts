export type * from "./types.ts";
export { CATALOG } from "./catalog.ts";
export { OCCASIONS, SUBTYPES } from "./rules.ts";
export { scoreOutfit, outfitFormality, piecesOf } from "./score.ts";
export { rankOutfits, recommendOutfits, surpriseMe } from "./recommend.ts";
export type { RecommendInput } from "./recommend.ts";
export {
  availableItems, findSimilar, isAvailable, matchOutfitToCloset, similarity, validateGarment,
} from "./closet.ts";
export type { ClosetMatch, OutfitClosetMatch, PieceQuery } from "./closet.ts";
export { explain, narrationPayload, reasonText } from "./narrate.ts";
