import { lazy, memo, Suspense } from "react";
import { countRender, formatMs, formatPercent } from "@/shared/lib";
import { Card, Skeleton, StatCard } from "@/shared/ui";
import type { LogStatsData } from "../model/log-model";

// recharts (~130 KB gzip) is a component-level lazy chunk: the table can be used
// before the chart code has arrived.
const LatencyHistogram = lazy(() => import("./LatencyHistogram"));

/** OPTIMIZED: receives aggregates memoized by the page (computeStats in one pass). */
export const LogStats = memo(function LogStats({ stats: s }: { stats: LogStatsData }) {
  countRender("LogStats");
  return (
    <div className="mb-4 grid gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.6fr)]">
      <StatCard label="Записей в выборке" value={s.total.toLocaleString("ru-RU")} hint={`${s.dialogs.toLocaleString("ru-RU")} диалогов`} />
      <StatCard label="Исполнено запросов" value={formatPercent(s.total ? s.queries / s.total : null)} hint={`${s.queries} реплик`} />
      <StatCard label="Уточнений на диалог" value={s.dialogs ? (s.clarifications / s.dialogs).toFixed(2) : "—"} hint={`${s.clarifications} уточнений`} />
      <StatCard label="Латентность p50 / p95" value={formatMs(s.p50)} hint={`p95 = ${formatMs(s.p95)}`} />
      <Card className="p-3">
        <p className="mb-1 text-xs font-medium text-muted">Распределение латентности, мс</p>
        <Suspense fallback={<Skeleton className="h-[150px]" />}>
          <LatencyHistogram bins={s.bins} />
        </Suspense>
      </Card>
    </div>
  );
});
