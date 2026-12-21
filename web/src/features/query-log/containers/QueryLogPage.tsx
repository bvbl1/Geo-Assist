import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useDocumentTitle } from "@/shared/hooks";
import { countRender, markOnce, PerfProfiler } from "@/shared/lib";
import { AsyncBoundary, Button, Card, EmptyState, PageHeader } from "@/shared/ui";
import { useGetQueryLogQuery } from "../api/query-log-api";
import { EMPTY_FILTERS, LOG_SIZE, type LogFilters, type QueryLogRecord, type SortKey, type SortState } from "../model/types";
import { LogToolbar } from "../components/LogToolbar";
import { LogTable } from "../components/LogTable";
import { LogStats } from "../components/LogStats";
import LogDetails from "../components/LogDetails";

/*
 * BASELINE (unoptimized) version of the interpreter-log screen — the "before" state
 * of Assignment 2. All state lives here, every render re-filters, re-sorts,
 * re-indexes and re-aggregates the whole log (no memoization), and a 1-second "updated N s ago" clock re-renders
 * the entire screen (including all rows) every second.
 */

function compare(a: QueryLogRecord, b: QueryLogRecord, key: SortKey) {
  const x = a[key];
  const y = b[key];
  if (x == null && y == null) return 0;
  if (x == null) return 1;
  if (y == null) return -1;
  if (typeof x === "number" && typeof y === "number") return x - y;
  return String(x).localeCompare(String(y), "ru");
}

export function QueryLogPage() {
  countRender("QueryLogPage");
  useDocumentTitle("Журнал запросов");
  const log = useGetQueryLogQuery(LOG_SIZE);
  const [filters, setFilters] = useState<LogFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortState>({ key: "at", dir: "desc" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const all = log.data ?? [];
  const q = filters.search.trim().toLowerCase();
  const rows = all
    .filter(
      (r) =>
        (filters.kind === "all" || r.kind === filters.kind) &&
        (filters.channel === "all" || r.channel === filters.channel) &&
        (filters.relation === "all" || r.relation === filters.relation) &&
        (filters.category === "all" || r.category === filters.category) &&
        (!q ||
          r.message.toLowerCase().includes(q) ||
          (r.anchorName ?? "").toLowerCase().includes(q) ||
          r.dialogId.toLowerCase().includes(q)),
    )
    .sort((a, b) => (sort.dir === "asc" ? 1 : -1) * compare(a, b, sort.key));
  const dialogSizes = new Map<string, number>();
  for (const r of all) dialogSizes.set(r.dialogId, (dialogSizes.get(r.dialogId) ?? 0) + 1);
  const selected = all.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    if (log.data) markOnce("querylog:ready");
  }, [log.data]);

  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "at" || key === "processingMs" ? "desc" : "asc" }));

  return (
    <PerfProfiler id="QueryLogPage">
      <PageHeader
        eyebrow="Исследование"
        title="Журнал NL-запросов"
        description={`Сообщения из мессенджера и результат их интерпретации в пространственные запросы (${LOG_SIZE.toLocaleString("ru-RU")} записей).`}
        actions={
          <>
            <span className="text-xs text-muted">обновлено {Math.round((now - log.fulfilledTimeStamp!) / 1000) || 0} с назад</span>
            <Button variant="secondary" size="sm" onClick={() => log.refetch()} loading={log.isFetching}>
              <RefreshCw className="size-4" /> Обновить
            </Button>
          </>
        }
      />
      <AsyncBoundary loading={log.isLoading} error={log.error} onRetry={log.refetch}>
        {() => (
          <>
            <LogStats rows={rows} />
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
              <Card className="overflow-hidden">
                <LogToolbar filters={filters} onChange={(patch) => setFilters({ ...filters, ...patch })} />
                {rows.length === 0 ? (
                  <EmptyState title="Ничего не найдено" description="Измените фильтры или строку поиска." />
                ) : (
                  <LogTable
                    rows={rows}
                    dialogSizes={dialogSizes}
                    sort={sort}
                    onSort={onSort}
                    selectedId={selectedId}
                    hoveredId={hoveredId}
                    onSelect={setSelectedId}
                    onHover={setHoveredId}
                  />
                )}
                <p className="border-t border-border px-4 py-2 text-xs text-muted" aria-live="polite">
                  Показано {rows.length.toLocaleString("ru-RU")} из {all.length.toLocaleString("ru-RU")}
                </p>
              </Card>
              <div>
                {selected ? (
                  <LogDetails
                    record={selected}
                    dialog={all.filter((r) => r.dialogId === selected.dialogId).sort((a, b) => a.turn - b.turn)}
                    onClose={() => setSelectedId(null)}
                    onSelect={setSelectedId}
                  />
                ) : (
                  <Card className="p-4 text-sm text-muted">Выберите строку, чтобы увидеть разбор намерения, весь диалог и ориентир на карте.</Card>
                )}
              </div>
            </div>
          </>
        )}
      </AsyncBoundary>
    </PerfProfiler>
  );
}
