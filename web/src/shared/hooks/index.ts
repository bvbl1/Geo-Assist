import { useCallback, useEffect, useRef, useState } from "react";

/** Debounced copy of a value (search inputs, map moves). */
export function useDebounce<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false,
  );
  useEffect(() => {
    if (!window.matchMedia) return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · GeoAssist Console` : "GeoAssist Console";
  }, [title]);
}

/**
 * Keeps only the latest async operation alive: starting a new one aborts the
 * previous (e.g. user sends a new chat message before the last one was answered).
 * Works with anything that has `abort()` — dispatched thunks, RTK Query subscriptions.
 * Unmounting does NOT abort: results live in the global store, so a reply may
 * still arrive (and raise a notification) after the user has left the screen.
 */
export function useLatest<T extends { abort: () => void }>() {
  const ref = useRef<T | null>(null);
  return useCallback((next: T) => {
    ref.current?.abort();
    ref.current = next;
    return next;
  }, []);
}
