import type { Clock, KeyValueStorage } from "./contracts";

export const systemClock: Clock = { now: () => Date.now() };

export function createLocalStorage(prefix = "geoassist."): KeyValueStorage {
  const store = typeof window !== "undefined" ? window.localStorage : undefined;
  return {
    get<T>(key: string): T | null {
      try {
        const raw = store?.getItem(prefix + key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        return null;
      }
    },
    set<T>(key: string, value: T) {
      try {
        store?.setItem(prefix + key, JSON.stringify(value));
      } catch {
        /* quota exceeded or private mode — persistence is best-effort */
      }
    },
    remove(key: string) {
      store?.removeItem(prefix + key);
    },
  };
}

/** In-memory storage for tests. */
export function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    get: <T,>(key: string) => {
      const raw = map.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    },
    set: (key, value) => void map.set(key, JSON.stringify(value)),
    remove: (key) => void map.delete(key),
  };
}
