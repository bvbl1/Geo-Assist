import { createApi, type BaseQueryFn } from "@reduxjs/toolkit/query/react";
import { toAppError, type AppError } from "./errors";
import type { HttpClient, HttpRequest } from "../services/contracts";

/**
 * RTK Query base query. The HTTP client is not imported — it is taken from the
 * store's `extra` argument, i.e. injected by the composition root. Tests and the
 * mock/live switch swap the implementation without touching any endpoint.
 */
export type ApiArgs = string | Omit<HttpRequest, "signal">;

export const injectedBaseQuery: BaseQueryFn<ApiArgs, unknown, AppError> = async (
  args,
  api,
) => {
  const { http } = api.extra as { http: HttpClient };
  const request = typeof args === "string" ? { path: args } : args;
  try {
    return { data: await http.request({ ...request, signal: api.signal }) };
  } catch (error) {
    return { error: toAppError(error) };
  }
};

export const TAGS = [
  "Session",
  "Place",
  "PlaceState",
  "Favorite",
  "Suite",
  "Case",
  "Run",
  "Analytics",
] as const;

/**
 * Single API slice; every feature/entity adds its endpoints with
 * `baseApi.injectEndpoints`, so the slice itself knows nothing about features.
 */
export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: injectedBaseQuery,
  tagTypes: TAGS,
  keepUnusedDataFor: 60,
  endpoints: () => ({}),
});

/** GeoAssist envelope types. */
export type Envelope<T> = { data: T };
export type PageEnvelope<T> = {
  data: T[];
  pagination: { limit: number; offset: number; has_more: boolean };
};
