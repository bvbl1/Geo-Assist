import { useSearchParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { Gauge, HelpCircle, MessagesSquare, Target, Timer } from "lucide-react";
import { useDocumentTitle } from "@/shared/hooks";
import { CATEGORY_LABELS, formatDateTime, formatMs, formatPercent } from "@/shared/lib";
import { RELATION_LABELS, type Relation } from "@/entities/spatial-intent";
import { ErrorState, PageHeader, SegmentedControl, Select, StatCard } from "@/shared/ui";
import { useGetSummaryQuery, type Period } from "../api/analytics-api";
import { AccuracyChart, ChartCard, ColumnChart, HBarChart, LegendItem, OUTCOME_SERIES, TurnsByDayChart } from "../components/Charts";

const PERIODS: { value: Period; label: string }[] = [
  { value: "7d", label: "7 дней" },
  { value: "30d", label: "30 дней" },
  { value: "all", label: "Всё время" },
];

/** Filters live in the URL so a dashboard view can be shared. */
function useDashboardFilters() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("period");
  const period: Period = raw === "7d" || raw === "all" ? raw : "30d";
  const suiteId = params.get("suite") ?? undefined;
  const set = (patch: { period?: Period; suite?: string }) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  return { period, suiteId, set };
}

export function DashboardPage() {
  useDocumentTitle("Аналитика");
  const { period, suiteId, set } = useDashboardFilters();
  const summary = useGetSummaryQuery({ period, suiteId });
  const d = summary.data;
  const loading = summary.isLoading;
  const relations = (d?.relations ?? []).map((r) => ({ ...r, label: RELATION_LABELS[r.relation as Relation] ?? r.relation }));
  const categories = (d?.categories ?? []).map((c) => ({ ...c, label: CATEGORY_LABELS[c.category] ?? c.category }));

  return (
    <div>
      <PageHeader
        eyebrow="Dashboard"
        title="Аналитика NL-интерпретатора"
        description="Метрики из диссертации: доля правильно выполненных задач, количество уточнений и время обработки. Источник — журнал запросов к интерпретатору и прогоны экспериментов."
        actions={
          <>
            <SegmentedControl label="Период" size="sm" value={period} onChange={(p) => set({ period: p })} options={PERIODS} />
            {d && d.suites.length > 0 && (
              <Select aria-label="Набор экспериментов" className="h-8 w-56 text-xs" value={d.selectedSuiteId ?? ""} onChange={(e) => set({ suite: e.target.value })}>
                {d.suites.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            )}
          </>
        }
      />
      {summary.error && <ErrorState error={summary.error} onRetry={summary.refetch} className="mx-0 mb-4" />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          loading={loading}
          label="Точность (последний прогон)"
          icon={<Target className="size-4" />}
          value={formatPercent(d?.kpis.taskSuccessRate)}
          hint={d?.kpis.lastRunLabel ? `прогон: ${d.kpis.lastRunLabel}` : "прогонов за период нет"}
        />
        <StatCard
          loading={loading}
          label="Исполнено сразу"
          icon={<Gauge className="size-4" />}
          value={formatPercent(d?.kpis.executedShare)}
          hint="доля реплик, ставших запросом"
        />
        <StatCard
          loading={loading}
          label="Уточнений на диалог"
          icon={<HelpCircle className="size-4" />}
          value={d?.kpis.clarificationsPerDialog?.toFixed(2) ?? "—"}
          hint={d ? `${d.kpis.dialogs} диалогов · ${d.kpis.turns} реплик` : undefined}
        />
        <StatCard
          loading={loading}
          label="Медианное время обработки"
          icon={<Timer className="size-4" />}
          value={formatMs(d?.kpis.medianLatencyMs)}
          hint="на стороне интерпретатора"
        />
      </div>

      {d && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <ChartCard
            title="Реплики по дням и исход интерпретации"
            description="Сколько сообщений чата стали запросом, уточнением или не распознаны"
            rows={d.turnsByDay}
            columns={[
              { key: "date", label: "Дата" },
              { key: "query", label: "Исполнено" },
              { key: "clarification", label: "Уточнение" },
              { key: "unsupported", label: "Не распознано" },
            ]}
            legend={OUTCOME_SERIES.map((s) => <LegendItem key={s.key} color={s.color} label={s.label} />)}
          >
            <TurnsByDayChart data={d.turnsByDay} />
          </ChartCard>
          <ChartCard
            title="Точность по прогонам"
            description="Доля пройденных кейсов набора в каждом прогоне"
            rows={d.accuracyByRun}
            columns={[
              { key: "label", label: "Прогон" },
              { key: "date", label: "Дата", format: (v) => formatDateTime(String(v)) },
              { key: "accuracy", label: "Точность", format: (v) => formatPercent(Number(v)) },
              { key: "clarificationsPerCase", label: "Уточн./кейс", format: (v) => Number(v).toFixed(2) },
              { key: "avgLatencyMs", label: "Латентность", format: (v) => formatMs(Number(v)) },
            ]}
          >
            <AccuracyChart data={d.accuracyByRun} />
          </ChartCard>
          <ChartCard
            title="Пространственные отношения"
            description="Какие отношения встречаются в запросах"
            rows={relations}
            columns={[{ key: "label", label: "Отношение" }, { key: "value", label: "Реплик" }]}
            height={160}
          >
            <HBarChart data={relations} labelKey="label" valueKey="value" label="Реплик" />
          </ChartCard>
          <ChartCard
            title="Время обработки"
            description="Распределение времени интерпретации, мс"
            rows={d.latency}
            columns={[{ key: "bucket", label: "Интервал" }, { key: "count", label: "Реплик" }]}
            height={160}
          >
            <ColumnChart data={d.latency} labelKey="bucket" valueKey="count" label="Реплик" />
          </ChartCard>
          <ChartCard
            title="Популярные ориентиры"
            rows={d.anchors}
            columns={[{ key: "name", label: "Ориентир" }, { key: "value", label: "Запросов" }]}
            height={200}
          >
            <HBarChart data={d.anchors} labelKey="name" valueKey="value" label="Запросов" />
          </ChartCard>
          <ChartCard
            title="Категории целей"
            rows={categories}
            columns={[{ key: "label", label: "Категория" }, { key: "value", label: "Реплик" }]}
            height={200}
          >
            <HBarChart data={categories} labelKey="label" valueKey="value" label="Реплик" />
          </ChartCard>
        </div>
      )}
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
        <MessagesSquare className="size-3.5" />
        Журнал пополняется из <Link to="/assistant" className="text-brand hover:underline">ассистента</Link>, точность — из{" "}
        <Link to="/experiments" className="text-brand hover:underline">экспериментов</Link>. Обновление после прогона происходит автоматически
        (инвалидация тега Analytics по событию runFinished).
      </p>
    </div>
  );
}
