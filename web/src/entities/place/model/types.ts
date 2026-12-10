import type { CategoryCode } from "@/shared/api";

export type { Place, Category, CategoryCode, PlaceState, Favorite } from "@/shared/api";

/** Query understood by `GET /api/v1/places` (geo params must be given together). */
export interface PlaceQuery {
  q?: string;
  category?: CategoryCode;
  tag?: string[];
  longitude?: number;
  latitude?: number;
  radius_m?: number;
  limit?: number;
  offset?: number;
}

export const hasGeo = (q: PlaceQuery) =>
  q.longitude !== undefined && q.latitude !== undefined && q.radius_m !== undefined;
