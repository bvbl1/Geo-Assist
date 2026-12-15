import type { Place, PlaceState, User } from "@/shared/api";
import points from "../data/astana-points.json";
import { hexId, persisted } from "./persist";

/** Mirrors internal/platform/mongostore/seed.go so mock and live data look alike. */
const CATS = ["cafe", "park", "library", "coworking", "attraction"] as const;
const NAMES = ["Кофейня", "Парк", "Библиотека", "Коворкинг", "Достопримечательность"];
const SEEDED_AT = "2026-11-07T08:00:00Z";

export const PLACES: Place[] = (points.points as [number, number, string][]).map(([lon, lat, street], i) => {
  const c = i % 5;
  return {
    id: hexId("a1", i + 1),
    name: `Астана — ${NAMES[c]} ${String(i + 1).padStart(2, "0")} (демо)`,
    description: "Синтетическое учебное место в Астане. Название и характеристики вымышлены.",
    category: CATS[c]!,
    tags: c === 0 || c === 2 || c === 3 ? ["demo", "quiet", "wifi"] : ["demo", "outdoor"],
    address: `Астана, возле ${street}; учебная точка ${String(i + 1).padStart(2, "0")} (не реальный адрес)`,
    location: { longitude: lon, latitude: lat },
    version: 1,
    created_at: SEEDED_AT,
    updated_at: SEEDED_AT,
    distance_m: null,
  };
});

export const CATEGORIES = CATS.map((code, i) => ({
  code,
  name: ["Кафе", "Парк", "Библиотека", "Коворкинг", "Достопримечательность"][i]!,
}));

interface MockUser extends User {
  password: string;
}

const DEMO_PASSWORD = "Student-demo-2026!";

function seedUsers(): MockUser[] {
  const users: MockUser[] = [
    {
      id: hexId("b0", 0),
      email: "admin@geoassist.local",
      password: "Admin-demo-2026!",
      display_name: "Demo Administrator",
      role: "admin",
      preferred_categories: [],
      created_at: SEEDED_AT,
      updated_at: SEEDED_AT,
    },
  ];
  for (let i = 1; i <= 5; i++)
    users.push({
      id: hexId("b0", i),
      email: `student${String(i).padStart(2, "0")}@geoassist.local`,
      password: DEMO_PASSWORD,
      display_name: `Demo Student ${String(i).padStart(2, "0")}`,
      role: "user",
      preferred_categories: [CATS[(i + 4) % 5]!],
      created_at: SEEDED_AT,
      updated_at: SEEDED_AT,
    });
  return users;
}

export const catalogDb = persisted("catalog.v1", () => ({
  users: seedUsers(),
  sessionUserId: null as string | null,
  /** userId → placeId → state */
  states: {} as Record<string, Record<string, PlaceState>>,
}));

export const publicUser = ({ password: _password, ...user }: MockUser): User => user;

export function currentUser(): MockUser | null {
  const db = catalogDb.get();
  return db.users.find((u) => u.id === db.sessionUserId) ?? null;
}

export function placeState(userId: string, placeId: string): PlaceState {
  return (
    catalogDb.get().states[userId]?.[placeId] ?? {
      place_id: placeId,
      favorite: false,
      favorited_at: null,
      rating: null,
      updated_at: null,
    }
  );
}
