import type { components } from "./generated/schema";

/** Types generated from api/openapi.yaml (`npm run api:generate`). */
export type User = components["schemas"]["User"];
export type Place = components["schemas"]["Place"];
export type Category = components["schemas"]["Category"];
export type PlaceState = components["schemas"]["State"];
export type Favorite = components["schemas"]["Favorite"];
export type Coordinates = components["schemas"]["Coordinates"];
export type CategoryCode = Place["category"];

export const CATEGORY_CODES: readonly CategoryCode[] = [
  "cafe",
  "park",
  "library",
  "coworking",
  "attraction",
];
