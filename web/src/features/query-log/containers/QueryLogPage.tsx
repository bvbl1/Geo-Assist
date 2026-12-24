import { lazy, memo, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useDocumentTitle } from "@/shared/hooks";
import { countRender, markOnce, PerfProfiler } from "@/shared/lib";
import { AsyncBoundary, Button, Card, EmptyState, PageHeader, Skeleton } from "@/shared/ui";
import { useGetQueryLogQuery } from "../api/query-log-api";
import { computeStats, filterRecords, indexDialogs, nextSort, prepare, sortRecords } from "../model/log-model";
import { EMPTY_FILTERS, LOG_SIZE, type LogFilters, type SortKey, type SortState } from "../model/types";
import { LogToolbar } from "../components/LogToolbar";
import { LogTable } from "../components/LogTable";
import { LogStats } from "../components/LogStats";

// Details panel (and, behind it, Leaflet) is fetched on the first row selection.
const LogDetails = lazy(() => import("../components/LogDetails"));

/*
 * OPTIMIZED interpreter-log screen ("after" state of Assignment 2):
 *  - derived data in useMemo, in stages (prepare → index → filter → sort → stats), so
 *    each stage recomputes only when its own inputs change;
 *  - filters go through useDeferredValue: the input stays responsive while the
 *    5,000-row filter runs as an interruptible background render;
 *  - stable callbacks (useCallback / state setters) keep the memoized children
 *    (toolbar, stats, table) from re-rendering;
 *  - the 1 s clock lives in its own tiny component (state colocation).
 */

/** "updated N s ago": the only part of the screen that changes every second. */
const UpdatedAgo = memo(function UpdatedAgo({ since }: { since: number | undefined }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="text-xs text-muted">обновлено {since ? Math.max(0, Math.round((now - since) / 1000)) : 0} с назад</span>;
});

export function QueryLogPage() {
  countRender("QueryLogPage");
  useDocumentTitle("Журнал запросов");
  const log = useGetQueryLogQuery(LOG_SIZE);
  const [filters, setFilters] = useState<LogFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortState>({ key: "at", dir: "desc" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const deferredFilters = useDeferredValue(filters);
  const stale = deferredFilters !== filters;

  const prepared = useMemo(() => prepare(log.data ?? []), [log.data]);
  const dialogs = useMemo(() => indexDialogs(prepared), [prepared]);
  const dialogSizes = useMemo(() => new Map([...dialogs].map(([id, list]) => [id, list.length])), [dialogs]);
  const byId = useMemo(() => new Map(prepared.map((r) => [r.id, r])), [prepared]);
  const filtered = useMemo(() => filterRecords(prepared, deferredFilters), [prepared, deferredFilters]);
  const rows = useMemo(() => sortRecords(filtered, sort), [filtered, sort]);
  const stats = useMemo(() => computeStats(filtered), [filtered]);
  const selected = selectedId ? byId.get(selectedId) ?? null : null;

  useEffect(() => {
    if (log.data) markOnce("querylog:ready");
  }, [log.data]);

  const onFilterChange = useCallback((patch: Partial<LogFilters>) => setFilters((f) => ({ ...f, ...patch })), []);
  const onSort = useCallback((key: SortKey) => setSort((s) => nextSort(s, key)), []);
  const onClose = useCallback(() => setSelectedId(null), []);

  return (
    <PerfProfiler id="QueryLogPage">
      <PageHeader
        eyebrow="Исследование"
        title="Журнал NL-запросов"
        description={`Сообщения из мессенджера и результат их интерпретации в пространственные запросы (${LOG_SIZE.toLocaleString("ru-RU")} записей).`}
        actions={
          <>
            <UpdatedAgo since={log.fulfilledTimeStamp} />
            <Button variant="secondary" size="sm" onClick={() => log.refetch()} loading={log.isFetching}>
              <RefreshCw className="size-4" /> Обновить
            </Button>
          </>
        }
      />
      <AsyncBoundary loading={log.isLoading} error={log.error} onRetry={log.refetch}>
        {() => (
          <>
            <LogStats stats={stats} />
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
              <Card className="overflow-hidden">
                <LogToolbar filters={filters} onChange={onFilterChange} />
                <div className={stale ? "opacity-70 transition-opacity" : "transition-opacity"} aria-busy={stale}>
                  {rows.length === 0 ? (
                    <EmptyState title="Ничего не найдено" description="Измените фильтры или строку поиска." />
                  ) : (
                    <LogTable rows={rows} dialogSizes={dialogSizes} sort={sort} onSort={onSort} selectedId={selectedId} onSelect={setSelectedId} />
                  )}
                </div>
                <p className="border-t border-border px-4 py-2 text-xs text-muted" aria-live="polite">
                  Показано {rows.length.toLocaleString("ru-RU")} из {prepared.length.toLocaleString("ru-RU")}
                </p>
              </Card>
              <div>
                {selected ? (
                  <Suspense fallback={<Skeleton className="h-96" />}>
                    <LogDetails record={selected} dialog={dialogs.get(selected.dialogId) ?? [selected]} onClose={onClose} onSelect={setSelectedId} />
                  </Suspense>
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
