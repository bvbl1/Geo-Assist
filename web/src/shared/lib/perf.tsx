import { Profiler, type ProfilerOnRenderCallback, type ReactNode } from "react";

/**
 * Performance instrumentation (Advanced Frontend, Assignment 2).
 *
 * Active in the `perf` build (`npm run build:perf`, React profiling build) or when the
 * URL contains `?perf`. Otherwise every function is a no-op, so production code pays
 * one boolean check. Data is exposed on `window.__GEO_PERF__` for the Playwright
 * benchmark (perf/bench.mjs) and for the on-screen PerfHud.
 */
export interface CommitSample {
  id: string;
  phase: string;
  actualMs: number;
  baseMs: number;
  at: number;
}

export interface PerfStore {
  /** Component name → how many times its function body ran. */
  renders: Record<string, number>;
  /** React <Profiler> commits. */
  commits: CommitSample[];
  reset(): void;
}

export const PERF_ENABLED =
  import.meta.env.MODE === "perf" ||
  (typeof location !== "undefined" && new URLSearchParams(location.search).has("perf"));

const store: PerfStore = {
  renders: {},
  commits: [],
  reset() {
    store.renders = {};
    store.commits = [];
  },
};

if (PERF_ENABLED && typeof window !== "undefined")
  (window as unknown as { __GEO_PERF__: PerfStore }).__GEO_PERF__ = store;

export const perfStore = store;

/** Call at the top of a component body to count how often it renders. */
export function countRender(name: string) {
  if (PERF_ENABLED) store.renders[name] = (store.renders[name] ?? 0) + 1;
}

/** `performance.mark(name)` once per page load (e.g. "table is on screen"). */
const marked = new Set<string>();
export function markOnce(name: string) {
  if (!PERF_ENABLED || marked.has(name) || typeof performance === "undefined") return;
  marked.add(name);
  performance.mark(name);
}

const onRender: ProfilerOnRenderCallback = (id, phase, actualMs, baseMs, _start, commitTime) => {
  store.commits.push({ id, phase, actualMs, baseMs, at: commitTime });
  if (store.commits.length > 5000) store.commits.splice(0, 1000);
};

/** React Profiler that records commit durations when instrumentation is on. */
export function PerfProfiler({ id, children }: { id: string; children: ReactNode }) {
  if (!PERF_ENABLED) return <>{children}</>;
  return (
    <Profiler id={id} onRender={onRender}>
      {children}
    </Profiler>
  );
}
