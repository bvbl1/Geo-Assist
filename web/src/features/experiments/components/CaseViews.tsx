import { useState } from "react";
import { ArrowRight, CheckCircle2, MessageSquare, Pencil, Trash2, XCircle } from "lucide-react";
import { CATEGORY_CODES } from "@/shared/api";
import { CATEGORY_LABELS, cn, formatMs } from "@/shared/lib";
import { Badge, Button, Card, Dialog, ErrorState, Field, Input, Select, Textarea } from "@/shared/ui";
import { describeExpected } from "../model/evaluate";
import { CASE_STATUSES, type CaseDraft, type CaseStatus, type ExpectedOutcome, type TestCase } from "../model/types";

const STATUS_TONE = { draft: "neutral", ready: "info", passed: "success", failed: "danger" } as const;

export function CaseCard({
  c,
  onEdit,
  onDelete,
  onMove,
}: {
  c: TestCase;
  onEdit: (c: TestCase) => void;
  onDelete: (c: TestCase) => void;
  onMove: (c: TestCase, status: CaseStatus) => void;
}) {
  return (
    <Card className="group p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium leading-snug">{c.title}</p>
        <div className="flex shrink-0 opacity-60 transition group-hover:opacity-100">
          <button type="button" aria-label={`Редактировать «${c.title}»`} onClick={() => onEdit(c)} className="rounded p-1 text-muted hover:bg-surface-2 hover:text-fg">
            <Pencil className="size-3.5" />
          </button>
          <button type="button" aria-label={`Удалить «${c.title}»`} onClick={() => onDelete(c)} className="rounded p-1 text-muted hover:bg-danger-soft hover:text-danger">
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
      <ol className="mt-2 space-y-1">
        {c.messages.map((m, i) => (
          <li key={i} className="flex gap-1.5 text-xs text-muted">
            <MessageSquare className="mt-0.5 size-3 shrink-0" /> <span>«{m}»</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 flex items-center gap-1 text-[11px] text-muted">
        <ArrowRight className="size-3" /> {describeExpected(c.expected)}
      </p>
      {c.lastResult && !c.lastResult.passed && (
        <p className="mt-1.5 rounded-md bg-danger-soft px-2 py-1 text-[11px] text-danger">{c.lastResult.mismatches.join("; ")}</p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {c.tags.map((t) => (
          <Badge key={t}>{t}</Badge>
        ))}
        {(c.status === "draft" || c.status === "ready") && (
          <button
            type="button"
            onClick={() => onMove(c, c.status === "draft" ? "ready" : "draft")}
            className="ml-auto text-[11px] font-medium text-brand hover:underline"
          >
            {c.status === "draft" ? "→ готов к прогону" : "← в черновик"}
          </button>
        )}
      </div>
    </Card>
  );
}

/** Kanban board by case status. */
export function CaseBoard({
  cases,
  onEdit,
  onDelete,
  onMove,
}: {
  cases: TestCase[];
  onEdit: (c: TestCase) => void;
  onDelete: (c: TestCase) => void;
  onMove: (c: TestCase, status: CaseStatus) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {CASE_STATUSES.map((col) => {
        const items = cases.filter((c) => c.status === col.value);
        return (
          <section key={col.value} aria-label={col.label} className="rounded-xl bg-surface-2/60 p-2">
            <h3 className="mb-2 flex items-center justify-between px-1 text-xs font-semibold text-muted">
              <span className="flex items-center gap-1.5">
                <Badge tone={STATUS_TONE[col.value]}>{col.label}</Badge>
              </span>
              <span className="tabular-nums">{items.length}</span>
            </h3>
            <div className="space-y-2">
              {items.map((c) => (
                <CaseCard key={c.id} c={c} onEdit={onEdit} onDelete={onDelete} onMove={onMove} />
              ))}
              {!items.length && <p className="px-1 py-4 text-center text-xs text-muted">Пусто</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function CaseTable({ cases, onEdit }: { cases: TestCase[]; onEdit: (c: TestCase) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-surface-2/60 text-left text-xs text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">Кейс</th>
            <th className="px-4 py-2 font-medium">Реплик</th>
            <th className="px-4 py-2 font-medium">Ожидается</th>
            <th className="px-4 py-2 font-medium">Статус</th>
            <th className="px-4 py-2 font-medium">Последний результат</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {cases.map((c) => (
            <tr key={c.id} className="cursor-pointer hover:bg-surface-2/50" onClick={() => onEdit(c)}>
              <td className="px-4 py-2.5 font-medium">{c.title}</td>
              <td className="px-4 py-2.5 tabular-nums">{c.messages.length}</td>
              <td className="px-4 py-2.5 text-xs text-muted">{describeExpected(c.expected)}</td>
              <td className="px-4 py-2.5">
                <Badge tone={STATUS_TONE[c.status]}>{CASE_STATUSES.find((s) => s.value === c.status)?.label}</Badge>
              </td>
              <td className="px-4 py-2.5 text-xs text-muted">
                {c.lastResult ? (
                  <span className="flex items-center gap-1">
                    {c.lastResult.passed ? <CheckCircle2 className="size-3.5 text-success" /> : <XCircle className="size-3.5 text-danger" />}
                    {c.lastResult.actualSummary} · {formatMs(c.lastResult.latencyMs)}
                  </span>
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- Case editor ---------------- */
const ANCHORS = ["aitu", "enu", "nu", "bayterek", "khan-shatyr", "expo", "mega", "akorda", "nurly-zhol", "central-park", "astana-arena", "hazret-sultan"];

export function CaseFormDialog({
  open,
  initial,
  onClose,
  onSubmit,
  pending,
  error,
}: {
  open: boolean;
  initial: TestCase | null;
  onClose: () => void;
  onSubmit: (draft: CaseDraft) => void;
  pending: boolean;
  error?: unknown;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [messages, setMessages] = useState(initial?.messages.join("\n") ?? "");
  const [status, setStatus] = useState<CaseStatus>(initial?.status ?? "ready");
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [expected, setExpected] = useState<ExpectedOutcome>(initial?.expected ?? { kind: "query" });
  const lines = messages.split("\n").map((m) => m.trim()).filter(Boolean);
  const invalid = !title.trim() || !lines.length;
  const set = (patch: Partial<ExpectedOutcome>) => setExpected((e) => ({ ...e, ...patch }));
  const opt = <T extends string>(v: string) => (v ? (v as T) : undefined);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? "Редактирование кейса" : "Новый тест-кейс"}
      description="Реплики диалога по одной в строке и ожидаемый итог последней реплики. Проверяются только заполненные поля."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Отмена</Button>
          <Button
            loading={pending}
            disabled={invalid}
            onClick={() =>
              onSubmit({
                title: title.trim(),
                messages: lines,
                status,
                tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
                expected: Object.fromEntries(Object.entries(expected).filter(([, v]) => v !== undefined && v !== "")) as ExpectedOutcome,
              })
            }
          >
            Сохранить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {Boolean(error) && <ErrorState compact error={error} />}
        <Field label="Название">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="Реплики пользователя (по одной в строке)">
          {(p) => <Textarea {...p} rows={3} value={messages} onChange={(e) => setMessages(e.target.value)} placeholder={"кафе рядом с AITU\nа теперь в пределах 500 м"} />}
        </Field>
        <fieldset className="rounded-lg border border-border p-3">
          <legend className="px-1 text-xs font-semibold text-muted">Ожидаемый результат</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Тип ответа">
              {(p) => (
                <Select {...p} value={expected.kind} onChange={(e) => set({ kind: e.target.value as ExpectedOutcome["kind"] })}>
                  <option value="query">Исполняемый запрос</option>
                  <option value="clarification">Уточнение</option>
                </Select>
              )}
            </Field>
            {expected.kind === "query" ? (
              <>
                <Field label="Категория">
                  {(p) => (
                    <Select {...p} value={expected.category ?? ""} onChange={(e) => set({ category: opt(e.target.value) })}>
                      <option value="">не проверять</option>
                      {CATEGORY_CODES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
                    </Select>
                  )}
                </Field>
                <Field label="Ориентир">
                  {(p) => (
                    <Select {...p} value={expected.anchorId ?? ""} onChange={(e) => set({ anchorId: opt(e.target.value) })}>
                      <option value="">не проверять</option>
                      {ANCHORS.map((a) => <option key={a}>{a}</option>)}
                    </Select>
                  )}
                </Field>
                <Field label="Отношение">
                  {(p) => (
                    <Select {...p} value={expected.relation ?? ""} onChange={(e) => set({ relation: opt(e.target.value) })}>
                      <option value="">не проверять</option>
                      <option value="near">near</option>
                      <option value="within">within</option>
                      <option value="nearest">nearest</option>
                    </Select>
                  )}
                </Field>
                <Field label="Расстояние, м">
                  {(p) => <Input {...p} type="number" min={1} value={expected.distance ?? ""} onChange={(e) => set({ distance: e.target.value ? Number(e.target.value) : undefined })} />}
                </Field>
                <Field label="Количество (limit)">
                  {(p) => <Input {...p} type="number" min={1} value={expected.limit ?? ""} onChange={(e) => set({ limit: e.target.value ? Number(e.target.value) : undefined })} />}
                </Field>
              </>
            ) : (
              <Field label="Что уточнить">
                {(p) => (
                  <Select {...p} value={expected.clarifySlot ?? ""} onChange={(e) => set({ clarifySlot: opt(e.target.value) })}>
                    <option value="">не проверять</option>
                    <option value="anchor">anchor</option>
                    <option value="target">target</option>
                  </Select>
                )}
              </Field>
            )}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Статус">
            {(p) => (
              <Select {...p} value={status} onChange={(e) => setStatus(e.target.value as CaseStatus)} className={cn()}>
                {CASE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Теги (через запятую)">{(p) => <Input {...p} value={tags} onChange={(e) => setTags(e.target.value)} />}</Field>
        </div>
      </div>
    </Dialog>
  );
}
