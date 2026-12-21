import { useEffect, useState } from "react";
import { PERF_ENABLED, perfStore } from "../lib/perf";

interface Snapshot {
  renders: [string, number][];
  commits: number;
  lastMs: number;
  maxMs: number;
  totalMs: number;
}

function snapshot(): Snapshot {
  const c = perfStore.commits;
  return {
    renders: Object.entries(perfStore.renders).sort((a, b) => b[1] - a[1]).slice(0, 8),
    commits: c.length,
    lastMs: c.at(-1)?.actualMs ?? 0,
    maxMs: c.reduce((m, s) => Math.max(m, s.actualMs), 0),
    totalMs: c.reduce((m, s) => m + s.actualMs, 0),
  };
}

/**
 * On-screen readout of the React Profiler data (perf builds / `?perf` only):
 * render counts per instrumented component and commit durations. Used for the
 * profiling screenshots of Assignment 2. Polls instead of subscribing so that the
 * HUD itself never shows up in the measured commits.
 */
export function PerfHud() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (!PERF_ENABLED) return;
    const t = setInterval(() => setSnap(snapshot()), 500);
    return () => clearInterval(t);
  }, []);
  if (!PERF_ENABLED || !snap) return null;
  return (
    <div className="fixed right-3 bottom-3 z-[3000] w-64 rounded-lg border border-border bg-surface/95 p-3 font-mono text-[11px] shadow-lg backdrop-blur">
      <div className="mb-1 flex items-center justify-between">
        <button type="button" className="font-semibold text-fg" onClick={() => setOpen((v) => !v)}>
          React Profiler {open ? "▾" : "▸"}
        </button>
        <button type="button" className="text-brand" onClick={() => perfStore.reset()}>
          reset
        </button>
      </div>
      {open && (
        <>
          <p>commits: {snap.commits}</p>
          <p>last commit: {snap.lastMs.toFixed(1)} ms</p>
          <p>max commit: {snap.maxMs.toFixed(1)} ms</p>
          <p>total render: {snap.totalMs.toFixed(0)} ms</p>
          <p className="mt-1.5 font-semibold text-fg">renders by component</p>
          {snap.renders.map(([name, n]) => (
            <p key={name} className="flex justify-between">
              <span className="truncate">{name}</span>
              <span className="tabular-nums">{n.toLocaleString("ru-RU")}</span>
            </p>
          ))}
        </>
      )}
    </div>
  );
}
