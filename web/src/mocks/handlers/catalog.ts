import { http } from "msw";
import { haversineMeters } from "@/shared/lib";
import { CATEGORIES, PLACES, catalogDb, currentUser, placeState, publicUser } from "../db/catalog";
import { API, fail, intParam, noContent, ok, page, simulated } from "./utils";

const requireUser = () => currentUser();

/** Catalog, auth and favorites — used only in `mock` mode (live mode → Go API). */
export const catalogHandlers = [
  /* ---------- auth ---------- */
  http.post(
    `${API}/auth/login`,
    simulated(async ({ request }) => {
      const { email, password } = (await request.json()) as { email: string; password: string };
      const user = catalogDb.get().users.find((u) => u.email === email?.trim().toLowerCase());
      if (!user || user.password !== password) return fail(401, "INVALID_CREDENTIALS", "Invalid credentials");
      catalogDb.update((db) => void (db.sessionUserId = user.id));
      return ok(publicUser(user));
    }),
  ),
  http.post(
    `${API}/auth/register`,
    simulated(async ({ request }) => {
      const body = (await request.json()) as { email: string; password: string; display_name: string; preferred_categories?: string[] };
      const email = body.email.trim().toLowerCase();
      if (catalogDb.get().users.some((u) => u.email === email)) return fail(409, "EMAIL_ALREADY_EXISTS", "Email exists");
      const now = new Date().toISOString();
      const user = {
        id: crypto.randomUUID().replace(/-/g, "").slice(0, 24),
        email,
        password: body.password,
        display_name: body.display_name,
        role: "user" as const,
        preferred_categories: (body.preferred_categories ?? []) as never[],
        created_at: now,
        updated_at: now,
      };
      catalogDb.update((db) => void db.users.push(user));
      return ok(publicUser(user), 201);
    }),
  ),
  http.post(`${API}/auth/logout`, () => {
    catalogDb.update((db) => void (db.sessionUserId = null));
    return noContent();
  }),
  http.get(`${API}/me`, () => {
    const user = requireUser();
    return user ? ok(publicUser(user)) : fail(401, "UNAUTHENTICATED", "Authentication required");
  }),
  http.patch(
    `${API}/me`,
    simulated(async ({ request }) => {
      const user = requireUser();
      if (!user) return fail(401, "UNAUTHENTICATED", "Authentication required");
      const patch = (await request.json()) as { display_name?: string; preferred_categories?: string[] };
      const updated = catalogDb.update((db) => {
        const u = db.users.find((x) => x.id === user.id)!;
        if (patch.display_name !== undefined) u.display_name = patch.display_name;
        if (patch.preferred_categories !== undefined) u.preferred_categories = patch.preferred_categories as never[];
        u.updated_at = new Date().toISOString();
      });
      return ok(publicUser(updated.users.find((x) => x.id === user.id)!));
    }),
  ),

  /* ---------- catalog ---------- */
  http.get(`${API}/categories`, simulated(() => ok(CATEGORIES))),
  http.get(
    `${API}/places`,
    simulated(({ request }) => {
      const url = new URL(request.url);
      const q = url.searchParams.get("q")?.trim().toLowerCase();
      const category = url.searchParams.get("category");
      const tags = url.searchParams.getAll("tag");
      const lon = url.searchParams.get("longitude");
      const lat = url.searchParams.get("latitude");
      const radius = url.searchParams.get("radius_m");
      const geo = lon !== null && lat !== null && radius !== null;
      if ((lon !== null || lat !== null || radius !== null) && !geo)
        return fail(400, "VALIDATION_ERROR", "longitude, latitude and radius_m go together");
      const center = geo ? { longitude: Number(lon), latitude: Number(lat) } : null;
      let items = PLACES.filter(
        (p) =>
          (!q || p.name.toLowerCase().startsWith(q)) &&
          (!category || p.category === category) &&
          tags.every((t) => p.tags.includes(t)),
      ).map((p) => ({ ...p, distance_m: center ? haversineMeters(center, p.location) : null }));
      if (center) items = items.filter((p) => p.distance_m! <= Number(radius)).sort((a, b) => a.distance_m! - b.distance_m!);
      else items.sort((a, b) => a.name.localeCompare(b.name, "ru"));
      return page(items, intParam(url, "limit", 20, 1, 100), intParam(url, "offset", 0, 0, 10000));
    }),
  ),
  http.get(
    `${API}/places/:id`,
    simulated(({ params }) => {
      const place = PLACES.find((p) => p.id === params.id);
      return place ? ok(place) : fail(404, "NOT_FOUND", "Place not found");
    }),
  ),

  /* ---------- user state ---------- */
  http.get(
    `${API}/me/places/:id/state`,
    simulated(({ params }) => {
      const user = requireUser();
      if (!user) return fail(401, "UNAUTHENTICATED", "Authentication required");
      return ok(placeState(user.id, String(params.id)));
    }),
  ),
  ...(["put", "delete"] as const).map((method) =>
    http[method](
      `${API}/me/favorites/:id`,
      simulated(({ params }) => {
        const user = requireUser();
        if (!user) return fail(401, "UNAUTHENTICATED", "Authentication required");
        const id = String(params.id);
        if (!PLACES.some((p) => p.id === id)) return fail(404, "NOT_FOUND", "Place not found");
        const now = new Date().toISOString();
        catalogDb.update((db) => {
          const prev = placeState(user.id, id);
          db.states[user.id] = { ...db.states[user.id], [id]: { ...prev, favorite: method === "put", favorited_at: method === "put" ? now : null, updated_at: now } };
        });
        return ok(placeState(user.id, id));
      }),
    ),
  ),
  http.put(
    `${API}/me/ratings/:id`,
    simulated(async ({ params, request }) => {
      const user = requireUser();
      if (!user) return fail(401, "UNAUTHENTICATED", "Authentication required");
      const { rating } = (await request.json()) as { rating: number };
      const id = String(params.id);
      catalogDb.update((db) => {
        db.states[user.id] = { ...db.states[user.id], [id]: { ...placeState(user.id, id), rating, updated_at: new Date().toISOString() } };
      });
      return ok(placeState(user.id, id));
    }),
  ),
  http.delete(
    `${API}/me/ratings/:id`,
    simulated(({ params }) => {
      const user = requireUser();
      if (!user) return fail(401, "UNAUTHENTICATED", "Authentication required");
      const id = String(params.id);
      catalogDb.update((db) => {
        db.states[user.id] = { ...db.states[user.id], [id]: { ...placeState(user.id, id), rating: null, updated_at: new Date().toISOString() } };
      });
      return ok(placeState(user.id, id));
    }),
  ),
  http.get(
    `${API}/me/favorites`,
    simulated(({ request }) => {
      const user = requireUser();
      if (!user) return fail(401, "UNAUTHENTICATED", "Authentication required");
      const url = new URL(request.url);
      const states = Object.values(catalogDb.get().states[user.id] ?? {}).filter((s) => s.favorite);
      const items = states
        .sort((a, b) => (b.favorited_at ?? "").localeCompare(a.favorited_at ?? ""))
        .map((s) => ({ place: PLACES.find((p) => p.id === s.place_id)!, favorited_at: s.favorited_at!, rating: s.rating }))
        .filter((f) => f.place);
      return page(items, intParam(url, "limit", 20, 1, 100), intParam(url, "offset", 0));
    }),
  ),
  http.post(`${API}/interactions`, () => ok({ ok: true }, 201)),
];
