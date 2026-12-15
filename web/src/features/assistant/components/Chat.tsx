import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AlertTriangle, Bot, CornerDownLeft, HelpCircle, Loader2, MapPinned, RotateCcw, Search, Sparkles } from "lucide-react";
import { cn, formatMs, pluralRu } from "@/shared/lib";
import { Badge, Button, Textarea } from "@/shared/ui";
import type { ChatTurn } from "../model/dialog-slice";

export const EXAMPLE_DIALOGS: { title: string; messages: string[] }[] = [
  { title: "Уточнение радиуса", messages: ["Найди кафе рядом с AITU", "А теперь только в пределах 500 м"] },
  { title: "Ближайшие", messages: ["Покажи 3 ближайших коворкинга к EXPO"] },
  { title: "Неоднозначность", messages: ["Кафе рядом с университетом"] },
  { title: "Смена цели", messages: ["Парки возле Хан Шатыра в радиусе 2 км", "а библиотеки?"] },
];

/* ---------------- Message bubble ---------------- */
const KIND_META = {
  query: { icon: Search, label: "запрос", tone: "brand" },
  clarification: { icon: HelpCircle, label: "уточнение", tone: "warning" },
  unsupported: { icon: AlertTriangle, label: "не распознано", tone: "neutral" },
  error: { icon: AlertTriangle, label: "ошибка", tone: "danger" },
} as const;

export function MessageBubble({
  turn,
  interactive,
  onOption,
  onRetry,
  onShowVersion,
}: {
  turn: ChatTurn;
  interactive: boolean;
  onOption: (reply: string) => void;
  onRetry: (text: string) => void;
  onShowVersion: (v: number) => void;
}) {
  if (turn.role === "user")
    return (
      <li className="flex justify-end">
        <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2 text-sm whitespace-pre-wrap text-brand-fg shadow-sm">
          {turn.text}
        </p>
      </li>
    );
  const meta = KIND_META[turn.kind ?? "query"];
  const Icon = meta.icon;
  return (
    <li className="flex gap-2.5">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-brand">
        <Bot className="size-4" />
      </span>
      <div className="min-w-0 max-w-[88%] space-y-2">
        <div className={cn("rounded-2xl rounded-tl-md border px-3.5 py-2.5 text-sm", turn.kind === "error" ? "border-danger/30 bg-danger-soft" : "border-border bg-surface")}>
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <Badge tone={meta.tone}>
              <Icon className="size-3" /> {meta.label}
            </Badge>
            {turn.intentVersion !== undefined && turn.intentVersion > 0 && (
              <button type="button" onClick={() => onShowVersion(turn.intentVersion!)} className="text-[11px] text-muted underline-offset-2 hover:text-brand hover:underline">
                намерение v{turn.intentVersion}
              </button>
            )}
            {turn.latencyMs !== undefined && <span className="text-[11px] text-muted tabular-nums">· {formatMs(turn.latencyMs)}</span>}
          </div>
          <p className="leading-relaxed">{turn.text}</p>
          {turn.kind === "query" && turn.resultCount !== undefined && (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-brand">
              <MapPinned className="size-3.5" /> Найдено {turn.resultCount} {pluralRu(turn.resultCount, ["место", "места", "мест"])}
            </p>
          )}
          {turn.kind === "query" && turn.error && (
            <p className="mt-1.5 text-xs text-danger">Запрос построен, но поиск не выполнен: {turn.error.message}</p>
          )}
        </div>
        {turn.options && turn.options.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Варианты ответа">
            {turn.options.map((o) => (
              <button
                key={o.label}
                type="button"
                disabled={!interactive}
                onClick={() => onOption(o.reply)}
                className="rounded-full border border-brand/40 bg-brand-soft px-3 py-1 text-xs font-medium text-brand transition hover:bg-brand hover:text-brand-fg disabled:cursor-default disabled:opacity-50 disabled:hover:bg-brand-soft disabled:hover:text-brand"
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        {turn.retryText && interactive && (
          <Button size="sm" variant="outline" onClick={() => onRetry(turn.retryText!)}>
            <RotateCcw className="size-3.5" /> Повторить
          </Button>
        )}
      </div>
    </li>
  );
}

/* ---------------- Composer ---------------- */
export function Composer({ busy, onSend }: { busy: boolean; onSend: (text: string) => void }) {
  const [text, setText] = useState("");
  const submit = () => {
    if (!text.trim()) return;
    onSend(text);
    setText("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };
  return (
    <form
      className="flex items-end gap-2 border-t border-border bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Textarea
        aria-label="Сообщение ассистенту"
        placeholder="Например: «кафе с wifi рядом с AITU в пределах 700 м»"
        rows={1}
        className="max-h-32 min-h-10 resize-none"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        maxLength={500}
      />
      <Button type="submit" size="icon" className="size-10" aria-label="Отправить" disabled={!text.trim()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <CornerDownLeft className="size-4" />}
      </Button>
    </form>
  );
}

/* ---------------- Empty state with examples ---------------- */
export function ExamplePrompts({ onPick }: { onPick: (messages: string[]) => void }) {
  return (
    <div className="mx-auto max-w-md px-4 py-8 text-center">
      <span className="mx-auto mb-3 grid size-11 place-items-center rounded-full bg-brand-soft text-brand">
        <Sparkles className="size-5" />
      </span>
      <h2 className="font-semibold">Спросите о местах Астаны своими словами</h2>
      <p className="mt-1 text-sm text-muted">
        Ассистент строит пространственное намерение, уточняет недостающее и переводит запрос в геопоиск. Уточняйте условия следующими сообщениями — контекст сохраняется.
      </p>
      <div className="mt-5 grid gap-2 text-left sm:grid-cols-2">
        {EXAMPLE_DIALOGS.map((d) => (
          <button
            key={d.title}
            type="button"
            onClick={() => onPick(d.messages)}
            className="rounded-xl border border-border bg-surface p-3 text-left transition hover:border-brand/50 hover:bg-brand-soft/40"
          >
            <span className="block text-xs font-semibold text-brand">{d.title}</span>
            {d.messages.map((m) => (
              <span key={m} className="mt-1 block text-xs text-muted">
                «{m}»
              </span>
            ))}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Message list ---------------- */
export function MessageList({
  turns,
  busy,
  status,
  onOption,
  onRetry,
  onShowVersion,
}: {
  turns: ChatTurn[];
  busy: boolean;
  status: "idle" | "interpreting" | "searching";
  onOption: (reply: string) => void;
  onRetry: (text: string) => void;
  onShowVersion: (v: number) => void;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Braces matter: scrollIntoView may return a Promise, which React would treat as cleanup.
    end.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [turns.length, busy]);
  const lastAssistant = turns.findLastIndex((t) => t.role === "assistant");
  return (
    <div className="flex-1 overflow-y-auto px-4 py-4">
      <ol className="space-y-3" aria-live="polite" aria-label="История диалога">
        {turns.map((t, i) => (
          <MessageBubble
            key={t.id}
            turn={t}
            interactive={i === lastAssistant && !busy}
            onOption={onOption}
            onRetry={onRetry}
            onShowVersion={onShowVersion}
          />
        ))}
        {busy && (
          <li className="flex items-center gap-2 pl-9 text-xs text-muted" role="status">
            <Loader2 className="size-3.5 animate-spin" />
            {status === "searching" ? "Выполняю геопоиск…" : "Разбираю запрос…"}
          </li>
        )}
      </ol>
      <div ref={end} />
    </div>
  );
}
