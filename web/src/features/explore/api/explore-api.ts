import { baseApi, type Envelope, type PageEnvelope } from "@/shared/api";
import type { Favorite, PlaceState } from "@/entities/place";

export const exploreApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getPlaceState: build.query<PlaceState, string>({
      query: (id) => `/me/places/${id}/state`,
      transformResponse: (r: Envelope<PlaceState>) => r.data,
      providesTags: (_r, _e, id) => [{ type: "PlaceState", id }],
    }),
    setFavorite: build.mutation<PlaceState, { id: string; value: boolean }>({
      query: ({ id, value }) => ({ path: `/me/favorites/${id}`, method: value ? "PUT" : "DELETE" }),
      transformResponse: (r: Envelope<PlaceState>) => r.data,
      // Optimistic update: flip the heart immediately, roll back if the server fails.
      async onQueryStarted({ id, value }, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          exploreApi.util.updateQueryData("getPlaceState", id, (draft) => {
            draft.favorite = value;
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: (_r, _e, { id }) => [{ type: "PlaceState", id }, { type: "Favorite", id: "LIST" }],
    }),
    setRating: build.mutation<PlaceState, { id: string; rating: number | null }>({
      query: ({ id, rating }) =>
        rating === null
          ? { path: `/me/ratings/${id}`, method: "DELETE" }
          : { path: `/me/ratings/${id}`, method: "PUT", body: { rating } },
      transformResponse: (r: Envelope<PlaceState>) => r.data,
      invalidatesTags: (_r, _e, { id }) => [{ type: "PlaceState", id }, { type: "Favorite", id: "LIST" }],
    }),
    getFavorites: build.query<PageEnvelope<Favorite>, { offset: number }>({
      query: ({ offset }) => ({ path: "/me/favorites", query: { limit: 20, offset } }),
      providesTags: [{ type: "Favorite", id: "LIST" }],
    }),
  }),
});

export const {
  useGetPlaceStateQuery,
  useSetFavoriteMutation,
  useSetRatingMutation,
  useGetFavoritesQuery,
} = exploreApi;
