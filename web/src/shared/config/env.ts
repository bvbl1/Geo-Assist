/// <reference types="vite/client" />

declare const __DEFAULT_DATA_MODE__: "mock" | "live";

/**
 * Where data comes from:
 * - `mock`: every API is served by MSW in the browser (no backend needed);
 * - `live`: catalog, auth and favorites go to the Go backend; research APIs that
 *   the backend does not have yet (NL interpreter, experiments, analytics) stay mocked.
 */
export type DataMode = "mock" | "live";

export const env = {
  defaultDataMode: __DEFAULT_DATA_MODE__ as DataMode,
  apiBase: "/api/v1",
  tileUrl:
    (import.meta.env.VITE_MAP_TILE_URL as string | undefined) ||
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  tileAttribution:
    (import.meta.env.VITE_MAP_ATTRIBUTION as string | undefined) ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
} as const;

/** Astana centre (Bayterek) — default map centre. */
export const ASTANA_CENTER = { latitude: 51.1282, longitude: 71.4304 } as const;
