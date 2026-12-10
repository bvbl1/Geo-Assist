import { CATEGORY_CODES } from "@/shared/api";
import type { CategoryCode, PlaceQuery } from "@/entities/place";

/**
 * Explore filters live in the URL (shareable links, back/forward work).
 * These pure functions are the only place that knows the URL format.
 */
export interface ExploreFilters {
  q: string;
  category: CategoryCode | "";
  tags: string[];
  geo: boolean;
  latitude: number;
  longitude: number;
  radius: number;
  page: number;
}

export const PAGE_SIZE = 20;
const TAG_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/;

export function parseFilters(
  params: URLSearchParams,
  defaults: { radius: number; latitude: number; longitude: number },
): ExploreFilters {
  const num = (key: string, fallback: number, min: number, max: number) => {
    const v = Number(params.get(key));
    return params.has(key) && Number.isFinite(v) && v >= min && v <= max ? v : fallback;
  };
  const category = params.get("category") ?? "";
  return {
    q: (params.get("q") ?? "").slice(0, 120),
    category: (CATEGORY_CODES as readonly string[]).includes(category) ? (category as CategoryCode) : "",
    tags: params.getAll("tag").filter((t) => TAG_RE.test(t)).slice(0, 20),
    geo: params.get("geo") === "1",
    latitude: num("lat", defaults.latitude, -90, 90),
    longitude: num("lon", defaults.longitude, -180, 180),
    radius: Math.round(num("r", defaults.radius, 1, 50000)),
    page: Math.max(1, Math.trunc(num("page", 1, 1, 500))),
  };
}

export function serializeFilters(f: ExploreFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.category) p.set("category", f.category);
  f.tags.forEach((t) => p.append("tag", t));
  if (f.geo) {
    p.set("geo", "1");
    p.set("lat", f.latitude.toFixed(5));
    p.set("lon", f.longitude.toFixed(5));
    p.set("r", String(f.radius));
  }
  if (f.page > 1) p.set("page", String(f.page));
  return p;
}

export function toPlaceQuery(f: ExploreFilters): PlaceQuery {
  return {
    ...(f.q.trim() ? { q: f.q.trim().toLowerCase() } : {}),
    ...(f.category ? { category: f.category } : {}),
    ...(f.tags.length ? { tag: f.tags } : {}),
    ...(f.geo ? { latitude: f.latitude, longitude: f.longitude, radius_m: f.radius } : {}),
    limit: PAGE_SIZE,
    offset: (f.page - 1) * PAGE_SIZE,
  };
}
