import { countRender, formatMs, formatPercent } from "@/shared/lib";
import { Card, StatCard } from "@/shared/ui";
import type { QueryLogRecord } from "../model/types";
import LatencyHistogram from "./LatencyHistogram";

const BUCKETS = [0, 50, 75, 100, 125, 150, 200, 400, Infinity];

/** BASELINE: all aggregates are recomputed from scratch on every render (several passes + sorts). */
export function LogStats({ rows }: { rows: QueryLogRecord[] }) {
  countRender("LogStats");
  const latencies = [...rows].map((r) => r.processingMs).sort((a, b) => a - b);
  const p = (q: number) => (latencies.length ? latencies[Math.min(latencies.length - 1, Math.floor(q * latencies.length))]! : null);
  const queries = rows.filter((r) => r.kind === "query").length;
  const clarifications = rows.filter((r) => r.kind === "clarification").length;
  const dialogs = new Set(rows.map((r) => r.dialogId)).size;
  const bins = BUCKETS.slice(0, -1).map((min, i) => {
    const max = BUCKETS[i + 1]!;
    return {
      bucket: max === Infinity ? `${min}+` : `${min}–${max}`,
      count: rows.filter((r) => r.processingMs >= min && r.processingMs < max).length,
    };
  });
  return (
    <div className="mb-4 grid gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.6fr)]">
      <StatCard label="Записей в выборке" value={rows.length.toLocaleString("ru-RU")} hint={`${dialogs.toLocaleString("ru-RU")} диалогов`} />
      <StatCard label="Исполнено запросов" value={formatPercent(rows.length ? queries / rows.length : null)} hint={`${queries} реплик`} />
      <StatCard label="Уточнений на диалог" value={dialogs ? (clarifications / dialogs).toFixed(2) : "—"} hint={`${clarifications} уточнений`} />
      <StatCard label="Латентность p50 / p95" value={formatMs(p(0.5))} hint={`p95 = ${formatMs(p(0.95))}`} />
      <Card className="p-3">
        <p className="mb-1 text-xs font-medium text-muted">Распределение латентности, мс</p>
        <LatencyHistogram bins={bins} />
      </Card>
    </div>
  );
}
