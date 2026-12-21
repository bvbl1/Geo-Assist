# Assignment 2 — before / after

Generated 2026-12-21T19:24:21.238Z by perf/compare.mjs.


## Bundle

| Metric | Before (a2-baseline) | After (a2-optimized) | Improvement |
|---|--:|--:|--:|
| Initial JS (gzip) | 361.6 KB | 151.1 KB | 58.2 % |
| Initial JS (raw) | 1,219.8 KB | 459.7 KB | 62.3 % |
| Initial JS chunks | 5 | 11 | — |
| Lazy JS (gzip) | 165.5 KB | 399.2 KB | — |

## Lighthouse (desktop)

| Metric | Before (a2-baseline) | After (a2-optimized) | Improvement |
|---|--:|--:|--:|
| Performance score | 60 | 80 | 33.3 % |
| FCP | 259 ms | 225 ms | 13.0 % |
| LCP | 259 ms | 882 ms | −240.5 % |
| Total Blocking Time | 37,637 ms | 433 ms | 98.8 % |
| Speed Index | 10,132 ms | 998 ms | 90.2 % |
| DOM size (elements) | 60,360 | 605 | 99.0 % |
| Main-thread work | 45,447 ms | 1,674 ms | 96.3 % |

## Load /query-log (Playwright, median of 5)

| Metric | Before (a2-baseline) | After (a2-optimized) | Improvement |
|---|--:|--:|--:|
| JS downloaded | 531.7 KB | 322.2 KB | 39.4 % |
| First Contentful Paint | 176 ms | 152 ms | 13.6 % |
| Table ready (5,000 rows loaded) | 2,176 ms | 678.7 ms | 68.8 % |
| Total Blocking Time | 2,458 ms | 141 ms | 94.3 % |
| Longest task | 1,828 ms | 161 ms | 91.2 % |
| React render time (Profiler) | 3,291.9 ms | 53.9 ms | 98.4 % |
| DOM elements | 60,378 | 631 | 99.0 % |
| Rows in DOM | 5,000 | 20 | 99.6 % |
| JS heap after GC | 58.1 MB | 13.3 MB | 77.1 % |

## Interactions (median of 3 sessions)

| Metric | Before (a2-baseline) | After (a2-optimized) | Improvement |
|---|--:|--:|--:|
| Typing in search — mean input→paint | 923.6 ms | 32.1 ms | 96.5 % |
| Typing in search — worst input→paint | 2,888.3 ms | 56.1 ms | 98.1 % |
| Typing in search — React render time | 8,009.1 ms | 53.2 ms | 99.3 % |
| Typing in search — row renders | 68,163 | 80 | 99.9 % |
| Filter change — mean input→paint | 2,020.8 ms | 33.8 ms | 98.3 % |
| Sort click — mean input→paint | 4,445.7 ms | 27.6 ms | 99.4 % |
| Row selection — mean input→paint | 3,557.7 ms | 36.5 ms | 99.0 % |
| Row selection — row renders | 170,000 | 0 | 100.0 % |
| Hover over 12 rows — React render time | 22,597.2 ms | 0.1 ms | 100.0 % |
| Hover over 12 rows — row renders | 195,000 | 0 | 100.0 % |
| Scrolling — average FPS | 1.5 fps | 60 fps | +3900 % (×40.0) |
| Scrolling — frames > 50 ms | 76 | 0 | 100.0 % |
| Scrolling — worst frame | 1,500 ms | 16.8 ms | 98.9 % |
| Idle 5 s — React commits | 14 | 5 | 64.3 % |
| Idle 5 s — React render time | 4,106 ms | 0.3 ms | 100.0 % |
| Idle 5 s — row renders | 40,000 | 0 | 100.0 % |
| JS heap after the session | 60.8 MB | 15.9 MB | 73.8 % |
