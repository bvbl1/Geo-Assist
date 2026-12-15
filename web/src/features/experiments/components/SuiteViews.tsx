import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, FlaskConical, Play, Square, XCircle } from "lucide-react";
import { cn, formatDateTime, formatMs, formatPercent, formatRelativeTime, pluralRu } from "@/shared/lib";
import { Badge, Button, Card, Dialog, ErrorState, Field, Input, Progress, Textarea } from "@/shared/ui";
import type { ActiveRun } from "../model/run-slice";
import type { CaseStatus, RunSummary, Suite } from "../model/types";

const STATUS_COLORS: Record<CaseStatus, string> = {
  draft: "bg-border",
  ready: "bg-info",
  passed: "bg-success",
  failed: "bg-danger",
};

export function StatusBar({ counts }: { counts: Record<CaseStatus, number> }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!total) return <div className="h-1.5 rounded-full bg-surface-2" />;
  return (
    <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
      {(Object.keys(STATUS_COLORS) as CaseStatus[]).map((k) =>
        counts[k] ? <div key={k} className={STATUS_COLORS[k]} style={{ width: (counts[k] / total) * 100 + "%" }} /> : null,
      )}
    </div>
  );
}

export function SuiteCard({ suite }: { suite: Suite }) {
  const rateTone = suite.passRate === null ? "neutral" : suite.passRate >= 0.85 ? "success" : suite.passRate >= 0.6 ? "warning" : "danger";
  return (
    <Link to={`/experiments/${suite.id}`} className="group block">
      <Card className="h-full p-4 transition group-hover:border-brand/50 group-hover:shadow-md">
        <div className="flex items-start justify-between gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
            <FlaskConical className="size-4" />
          </span>
          <Badge tone={rateTone}>{suite.passRate === null ? "нет прогонов" : `точность ${formatPercent(suite.passRate)}`}</Badge>
        </div>
        <h3 className="mt-3 font-semibold text-fg group-hover:text-brand">{suite.name}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{suite.description || "Без описания"}</p>
        <div className="mt-4 space-y-2">
          <StatusBar counts={suite.statusCounts} />
          <div className="flex justify-between text-xs text-muted">
            <span>
              {suite.caseCount} {pluralRu(suite.caseCount, ["кейс", "кейса", "кейсов"])} · {suite.runCount}{" "}
              {pluralRu(suite.runCount, ["прогон", "прогона", "прогонов"])}
            </span>
            {suite.lastRunAt && <span>{formatRelativeTime(suite.lastRunAt)}</span>}
          </div>
        </div>
      </Card>
    </Link>
  );
}

export function SuiteFormDialog({
  open,
  onClose,
  onSubmit,
  pending,
  error,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (v: { name: string; description: string }) => void;
  pending: boolean;
  error?: unknown;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const invalid = !name.trim();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Новый набор экспериментов"
      description="Набор объединяет тест-кейсы, которые прогоняются через NL-интерпретатор."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Отмена</Button>
          <Button loading={pending} disabled={invalid} onClick={() => onSubmit({ name, description })}>
            Создать
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {Boolean(error) && <ErrorState compact error={error} />}
        <Field label="Название" error={invalid && name ? "Введите название" : undefined}>
          {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} placeholder="Например, «Ablation: без контекста»" autoFocus />}
        </Field>
        <Field label="Описание">
          {(p) => <Textarea {...p} value={description} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
      </div>
    </Dialog>
  );
}

export function RunPanel({
  active,
  canRun,
  onRun,
  onCancel,
  readyCount,
}: {
  active: ActiveRun | null;
  canRun: boolean;
  onRun: () => void;
  onCancel: () => void;
  readyCount: number;
}) {
  if (active)
    return (
      <Card className="flex flex-wrap items-center gap-4 p-4">
        <div className="min-w-48 flex-1">
          <div className="mb-1.5 flex justify-between text-xs">
            <span className="font-medium">
              Прогон: {active.done}/{active.total || "…"}
            </span>
            <span className="text-muted">
              <CheckCircle2 className="mr-1 inline size-3 text-success" />
              {active.passed} · <XCircle className="mr-1 inline size-3 text-danger" />
              {active.done - active.passed}
            </span>
          </div>
          <Progress value={active.done} max={Math.max(1, active.total)} label="Прогресс прогона" />
          {active.currentCase && <p className="mt-1.5 truncate text-xs text-muted">Сейчас: {active.currentCase}</p>}
        </div>
        <Button variant="outline" onClick={onCancel}>
          <Square className="size-3.5" /> Остановить
        </Button>
      </Card>
    );
  return (
    <Button onClick={onRun} disabled={!canRun} title={canRun ? undefined : "Другой прогон уже выполняется"}>
      <Play className="size-4" /> Запустить прогон ({readyCount})
    </Button>
  );
}

export function RunsTable({ runs }: { runs: RunSummary[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-surface-2/60 text-left text-xs text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">Прогон</th>
            <th className="px-4 py-2 font-medium">Интерпретатор</th>
            <th className="px-4 py-2 font-medium">Точность</th>
            <th className="px-4 py-2 font-medium">Уточнений</th>
            <th className="px-4 py-2 font-medium">Латентность</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {runs.map((r) => {
            const acc = r.passed / r.total;
            return (
              <tr key={r.id} className="hover:bg-surface-2/50">
                <td className="px-4 py-2.5">
                  <Link to={`/experiments/${r.suiteId}/runs/${r.id}`} className="font-medium text-brand hover:underline">
                    {formatDateTime(r.startedAt)}
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-muted">{r.interpreter}</td>
                <td className="px-4 py-2.5">
                  <span className={cn("font-medium tabular-nums", acc >= 0.85 ? "text-success" : acc >= 0.6 ? "text-warn" : "text-danger")}>
                    {formatPercent(acc)}
                  </span>{" "}
                  <span className="text-xs text-muted">
                    ({r.passed}/{r.total})
                  </span>
                </td>
                <td className="px-4 py-2.5 tabular-nums">{r.clarifications}</td>
                <td className="px-4 py-2.5 tabular-nums">{formatMs(r.avgLatencyMs)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
