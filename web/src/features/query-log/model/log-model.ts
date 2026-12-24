import type { LogFilters, QueryLogRecord, SortKey, SortState } from "./types";

/**
 * Pure data processing for the query-log grid. Every function is O(n) or O(n log n)
 * and is called from `useMemo`, so it runs only when its inputs change.
 */

/** Record plus values derived once per dataset instead of once per render. */
export interface PreparedRecord extends QueryLogRecord {
  /** Lower-cased text the search box matches against. */
  haystack: string;
  /** Pre-formatted timestamp (one shared Intl formatter). */
  atLabel: string;
}

const AT_FORMAT = new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function prepare(records: QueryLogRecord[]): PreparedRecord[] {
  return records.map((r) => ({
    ...r,
    haystack: `${r.message} ${r.anchorName ?? ""} ${r.dialogId}`.toLowerCase(),
    atLabel: AT_FORMAT.format(Date.parse(r.at)),
  }));
}

/** dialogId → records of the dialog in turn order (one pass + small sorts). */
export function indexDialogs<T extends QueryLogRecord>(records: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const r of records) {
    const list = map.get(r.dialogId);
    if (list) list.push(r);
    else map.set(r.dialogId, [r]);
  }
  for (const list of map.values()) list.sort((a, b) => a.turn - b.turn);
  return map;
}

export function filterRecords<T extends PreparedRecord>(records: T[], f: LogFilters): T[] {
  const q = f.search.trim().toLowerCase();
  if (!q && f.kind === "all" && f.channel === "all" && f.relation === "all" && f.category === "all") return records;
  return records.filter(
    (r) =>
      (f.kind === "all" || r.kind === f.kind) &&
      (f.channel === "all" || r.channel === f.channel) &&
      (f.relation === "all" || r.relation === f.relation) &&
      (f.category === "all" || r.category === f.category) &&
      (!q || r.haystack.includes(q)),
  );
}

const collator = new Intl.Collator("ru");

function compare(a: QueryLogRecord, b: QueryLogRecord, key: SortKey) {
  const x = a[key];
  const y = b[key];
  if (x == null && y == null) return 0;
  if (x == null) return 1;
  if (y == null) return -1;
  if (typeof x === "number" && typeof y === "number") return x - y;
  // ISO timestamps and ids compare correctly as plain strings — no locale needed.
  if (key === "at") return x < y ? -1 : x > y ? 1 : 0;
  return collator.compare(String(x), String(y));
}

export function sortRecords<T extends QueryLogRecord>(records: T[], s: SortState): T[] {
  const sign = s.dir === "asc" ? 1 : -1;
  return [...records].sort((a, b) => sign * compare(a, b, s.key));
}

export function nextSort(s: SortState, key: SortKey): SortState {
  if (s.key === key) return { key, dir: s.dir === "asc" ? "desc" : "asc" };
  return { key, dir: key === "at" || key === "processingMs" ? "desc" : "asc" };
}

export interface LogStatsData {
  total: number;
  dialogs: number;
  queries: number;
  clarifications: number;
  p50: number | null;
  p95: number | null;
  bins: { bucket: string; count: number }[];
}

const BUCKETS = [0, 50, 75, 100, 125, 150, 200, 400, Infinity];

/** All aggregates in one pass (+ one numeric sort for percentiles). */
export function computeStats(records: QueryLogRecord[]): LogStatsData {
  const counts = new Array<number>(BUCKETS.length - 1).fill(0);
  const latencies = new Float64Array(records.length);
  const dialogs = new Set<string>();
  let queries = 0;
  let clarifications = 0;
  records.forEach((r, i) => {
    latencies[i] = r.processingMs;
    dialogs.add(r.dialogId);
    if (r.kind === "query") queries++;
    else if (r.kind === "clarification") clarifications++;
    let b = 0;
    while (r.processingMs >= BUCKETS[b + 1]!) b++;
    counts[b]!++;
  });
  latencies.sort();
  const p = (q: number) => (records.length ? latencies[Math.min(records.length - 1, Math.floor(q * records.length))]! : null);
  return {
    total: records.length,
    dialogs: dialogs.size,
    queries,
    clarifications,
    p50: p(0.5),
    p95: p(0.95),
    bins: counts.map((count, i) => {
      const min = BUCKETS[i]!;
      const max = BUCKETS[i + 1]!;
      return { bucket: max === Infinity ? `${min}+` : `${min}–${max}`, count };
    }),
  };
}
