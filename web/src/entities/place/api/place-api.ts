import { baseApi, type Envelope, type PageEnvelope } from "@/shared/api";
import type { Category, Place, PlaceQuery } from "../model/types";

/**
 * Catalog endpoints shared by several features (explore, assistant). They live in
 * the entity layer so that features do not depend on each other.
 */
export const placeApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    searchPlaces: build.query<PageEnvelope<Place>, PlaceQuery>({
      query: (q) => ({ path: "/places", query: { ...q } }),
      providesTags: (res) => [
        { type: "Place", id: "LIST" },
        ...(res?.data ?? []).map((p) => ({ type: "Place" as const, id: p.id })),
      ],
    }),
    getPlace: build.query<Place, string>({
      query: (id) => `/places/${encodeURIComponent(id)}`,
      transformResponse: (r: Envelope<Place>) => r.data,
      providesTags: (_r, _e, id) => [{ type: "Place", id }],
    }),
    getCategories: build.query<Category[], void>({
      query: () => "/categories",
      transformResponse: (r: Envelope<Category[]>) => r.data,
      keepUnusedDataFor: 3600,
    }),
  }),
});

export const { useSearchPlacesQuery, useGetPlaceQuery, useGetCategoriesQuery } = placeApi;
