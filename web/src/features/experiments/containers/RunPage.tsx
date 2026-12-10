import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { useDocumentTitle } from "@/shared/hooks";
import { formatDateTime, formatMs, formatPercent } from "@/shared/lib";
import { AsyncBoundary, Card, PageHeader, StatCard } from "@/shared/ui";
import { useGetCasesQuery, useGetRunQuery } from "../api/experiments-api";
import { describeExpected } from "../model/evaluate";

export function RunPage() {
  const { suiteId = "", runId = "" } = useParams();
  const run = useGetRunQuery(runId);
  const cases = useGetCasesQuery(suiteId);
  useDocumentTitle("Результаты прогона");
  const byId = new Map((cases.data ?? []).map((c) => [c.id, c]));
  return (
    <div>
      <Link to={`/experiments/${suiteId}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> К набору
      </Link>
      <AsyncBoundary loading={run.isLoading} error={run.error} onRetry={run.refetch}>
        {() => {
          const r = run.data!;
          return (
            <>
              <PageHeader eyebrow="Прогон" title={formatDateTime(r.startedAt)} description={`Интерпретатор: ${r.interpreter}`} />
              <div className="mb-4 grid gap-3 sm:grid-cols-4">
                <StatCard label="Точность" value={formatPercent(r.passed / r.total)} hint={`${r.passed} из ${r.total}`} />
                <StatCard label="Провалено" value={r.total - r.passed} />
                <StatCard label="Уточнений" value={r.clarifications} hint={`${(r.clarifications / r.total).toFixed(2)} на кейс`} />
                <StatCard label="Средняя латентность" value={formatMs(r.avgLatencyMs)} hint="на реплику" />
              </div>
              <Card className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-surface-2/60 text-left text-xs text-muted">
                    <tr>
                      <th className="px-4 py-2 font-medium" />
                      <th className="px-4 py-2 font-medium">Кейс</th>
                      <th className="px-4 py-2 font-medium">Ожидалось</th>
                      <th className="px-4 py-2 font-medium">Получено</th>
                      <th className="px-4 py-2 font-medium">Время</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {r.results.map((res) => {
                      const c = byId.get(res.caseId);
                      return (
                        <tr key={res.caseId} className={res.passed ? "" : "bg-danger-soft/40"}>
                          <td className="px-4 py-2.5">
                            {res.passed ? <CheckCircle2 className="size-4 text-success" aria-label="пройден" /> : <XCircle className="size-4 text-danger" aria-label="провален" />}
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium">{c?.title ?? res.caseId}</p>
                            {c && <p className="text-xs text-muted">{c.messages.map((m) => `«${m}»`).join(" → ")}</p>}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted">{c ? describeExpected(c.expected) : "—"}</td>
                          <td className="px-4 py-2.5 text-xs">
                            {res.actualSummary}
                            {!res.passed && <p className="mt-0.5 text-danger">{res.mismatches.join("; ")}</p>}
                          </td>
                          <td className="px-4 py-2.5 text-xs tabular-nums">{formatMs(res.latencyMs)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </>
          );
        }}
      </AsyncBoundary>
    </div>
  );
}
