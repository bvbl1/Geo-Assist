# Performance profiling and optimization (Advanced Frontend, Assignment 2)

The data-intensive screen is **Журнал NL-запросов** (`/query-log`): 5,000 messages from
messenger dialogs, each passed through the rule-based NL → spatial-query interpreter.
It has full-text search, four filters, sortable columns, aggregates with a latency
histogram, and a details panel (whole dialog + anchor on a Leaflet map).

| Version | Git | What it is |
|---|---|---|
| Before | tag `a2-baseline` (commit `b41e5ea`) | deliberately naive implementation |
| After | tag `a2-optimized` (commits `727c221`, `5814e97`) | same UI, optimized |

Both versions render the same data (seeded generator in `web/src/mocks/db/query-log.ts`)
and the same markup, so the measurements compare only the implementation.

## Problems built into the baseline

| # | Problem | Where | Effect |
|---|---|---|---|
| P1 | Every route imported eagerly; manual `vendor-charts`/`vendor-map` chunks | `app/router.tsx`, `vite.config.ts` | recharts + leaflet in the initial load |
| P2 | All 5,000 rows in the DOM | `LogTable.tsx` | 60k DOM elements, 58 MB heap |
| P3 | No memoization: filter, sort, dialog index and aggregates recomputed on every render | `QueryLogPage.tsx`, `LogStats.tsx` | ~0.4–0.8 s per render |
| P4 | Rows are not memoized, callbacks are inline | `LogTable.tsx` | any state change re-renders 5,000 rows |
| P5 | Hover kept in React state | `QueryLogPage.tsx` | each mouse move over a row = full re-render |
| P6 | 1 s "updated N s ago" clock in the page component | `QueryLogPage.tsx` | full re-render every second, even when idle |
| P7 | Fresh `Intl` formatter per cell per render; `localeCompare` per comparison | `LogTable.tsx`, page | extra CPU per render |
| P8 | Typing filters synchronously | toolbar → page | input waits for the 5,000-row render |

## Optimizations

| Technique | Fixes | Code |
|---|---|---|
| Route-level `React.lazy` + `Suspense` (restored) | P1 | `app/router.tsx` |
| Component-level lazy: `LatencyHistogram` (recharts), `LogDetails` → lazy `MapView` (Leaflet) | P1 | `LogStats.tsx`, `QueryLogPage.tsx`, `shared/ui/map` |
| Removed manual vendor chunks (they captured RTK/react-redux/immer, so both vendor chunks became initial) | P1 | `vite.config.ts` |
| Virtualization with `react-window` `List` (~20 rows in the DOM) | P2 | `LogTable.tsx` |
| `useMemo` pipeline prepare → index → filter → sort → stats; one-pass aggregates | P3, P7 | `model/log-model.ts` |
| `React.memo` on `LogRow` (depends only on its record), `LogTable`, `LogHeader`, `LogToolbar`, `LogStats` | P4 | components |
| `useCallback` for filter/sort/close handlers; state setters passed directly | P4 | `QueryLogPage.tsx` |
| Hover in CSS (`hover:` class) | P5 | `LogTable.tsx` |
| Clock moved to `<UpdatedAgo>` (state colocation) | P6 | `QueryLogPage.tsx` |
| Formatted date and lower-cased search text computed once per dataset; shared `Intl.DateTimeFormat`/`Intl.Collator` | P7 | `model/log-model.ts` |
| `useDeferredValue(filters)` — interruptible background render for filtering | P8 | `QueryLogPage.tsx` |

## How it was measured

```powershell
npm run build:perf                     # React profiling build + mock data, in dist-perf
node perf/bundle-report.mjs --dist dist-baseline --label baseline
node perf/bench.mjs --label baseline --dist dist-baseline --runs 5 --port 4192
node perf/lighthouse.mjs --label baseline --dist dist-baseline --runs 5
node perf/compare.mjs                  # → perf/out/comparison.md
```

(the same for `optimized`; the baseline was built from a `git worktree` of `a2-baseline`).
Do not use port 4190: it is on the browsers' blocked-port list.

- **Instrumentation** (`shared/lib/perf.tsx`): React `<Profiler>` commit durations and
  per-component render counters, exposed on `window.__GEO_PERF__` and in an on-screen HUD
  (`?perf` or the `perf` build). It is a no-op in the normal build.
- **perf/bench.mjs** (Playwright, Chromium, 1440×900, cache disabled): load metrics are
  the median of 5 cold loads; interaction metrics the median of 3 sessions. Interaction
  latency = time from the input event to the next frame after it was handled (≈ INP).
- **perf/bundle-report.mjs** walks the static import graph from `index.html`: chunks
  reachable through static imports are "initial"; `import()` chunks are lazy.
- **perf/lighthouse.mjs**: Lighthouse 13, desktop preset, performance category, median of 5.
- Chrome traces of load + typing are saved for DevTools → Performance (`*-trace.json`).

Environment: Windows 11, Node 22, Chromium 1254 (Playwright 1.65), React 19.3.

## Results

See [performance/results/comparison.md](performance/results/comparison.md) for the full table.
Key numbers:

| Metric | Before | After | Improvement |
|---|--:|--:|--:|
| Initial JS (gzip) | 361.6 KB | 151.1 KB | 58.2 % |
| Lighthouse performance (desktop) | 60 | 80 | +20 pts |
| Lighthouse Total Blocking Time | 37,637 ms | 433 ms | 98.8 % |
| Table ready after navigation | 2,176 ms | 679 ms | 68.8 % |
| DOM elements | 60,378 | 631 | 99.0 % |
| JS heap after GC | 58.1 MB | 13.3 MB | 77.1 % |
| Typing in search, mean input→paint | 924 ms | 32 ms | 96.5 % |
| Sort click, mean input→paint | 4,446 ms | 28 ms | 99.4 % |
| Scrolling, average FPS | 1.5 | 60 | ×40 |
| Row renders while idle for 5 s | 40,000 | 0 | 100 % |

Notes for interpretation:

- Baseline interaction latencies include waiting behind the 1 s clock re-render (P6),
  which keeps the main thread ~70 % busy. The per-commit React time (≈ 750–860 ms before,
  2–6 ms after) is the cleaner per-update number.
- Lighthouse LCP is *worse* after (259 → 882 ms). In the baseline Lighthouse stopped
  with "page loaded too slowly" and the LCP candidate was the loading skeleton; the
  table never painted inside the window. In the optimized build the LCP element is the
  table, which waits for route chunk → data → render, and the histogram chunk loads
  after it. Preloading the route chunk would shorten this chain.
- The intermediate state "lazy routes, A1 manual chunks" gave 261.4 KB gzip initial JS;
  removing the manual chunks took it to 151.1 KB. So, for loading, the bundle-config
  fix mattered as much as lazy routes themselves.

## Trade-offs

- Virtualization: browser find-in-page and printing see only the visible rows; rows
  need a fixed height (40 px); a screen reader gets `aria-rowcount`/`aria-rowindex`
  instead of all rows in the DOM.
- Memoization adds code and memory for cached arrays (prepared records, indexes);
  correctness now depends on stable references (`filterRecords` returns the same array
  when no filter is set, callbacks are `useCallback`).
- `useDeferredValue` shows stale rows for a moment (dimmed, `aria-busy`).
- Lazy loading adds requests and a short skeleton on first use of a screen, the chart
  or the map; lazy JS grew from 165 KB to 399 KB gzip because code moved out of the
  initial set.
