/** Tiny persisted value: the mock backend keeps its "database" in localStorage. */
export interface Persisted<T> {
  get(): T;
  update(fn: (draft: T) => void): T;
  reset(): void;
}

const hasStorage = () => typeof localStorage !== "undefined";

export function persisted<T>(key: string, init: () => T): Persisted<T> {
  const storageKey = "geoassist.mockdb." + key;
  let value: T | undefined;
  const load = (): T => {
    if (value !== undefined) return value;
    try {
      const raw = hasStorage() ? localStorage.getItem(storageKey) : null;
      value = raw ? (JSON.parse(raw) as T) : init();
    } catch {
      value = init();
    }
    return value;
  };
  const save = () => {
    try {
      if (hasStorage()) localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      /* ignore quota errors */
    }
  };
  return {
    get: load,
    update(fn) {
      const v = load();
      fn(v);
      save();
      return v;
    },
    reset() {
      value = init();
      save();
    },
  };
}

/** Deterministic PRNG for seed data. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hexId = (prefix: string, n: number) =>
  (prefix + n.toString(16)).padStart(24, "0").slice(-24);
