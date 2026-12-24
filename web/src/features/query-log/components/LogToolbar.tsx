import { memo } from "react";
import { Search } from "lucide-react";
import { RELATION_LABELS } from "@/entities/spatial-intent";
import { CATEGORY_LABELS, countRender } from "@/shared/lib";
import { Input, Select } from "@/shared/ui";
import { CHANNEL_LABELS, KIND_LABELS, type LogFilters } from "../model/types";

const opts = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

/** Memoized: re-renders only when filters change (onChange is a stable useCallback). */
export const LogToolbar = memo(function LogToolbar({
  filters,
  onChange,
}: {
  filters: LogFilters;
  onChange: (patch: Partial<LogFilters>) => void;
}) {
  countRender("LogToolbar");
  const select = (key: Exclude<keyof LogFilters, "search">, label: string, labels: Record<string, string>) => (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      <Select
        aria-label={label}
        value={filters[key]}
        onChange={(e) => onChange({ [key]: e.target.value } as Partial<LogFilters>)}
        className="h-9 min-w-36"
      >
        <option value="all">Все</option>
        {opts(labels).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
  return (
    <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
      <label className="flex min-w-64 flex-1 flex-col gap-1 text-xs text-muted">
        Поиск по сообщению, ориентиру, диалогу
        <span className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted" />
          <Input
            aria-label="Поиск"
            placeholder="например: кафе, Байтерек, dlg-00042"
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            className="h-9 pl-8"
          />
        </span>
      </label>
      {select("kind", "Результат", KIND_LABELS)}
      {select("channel", "Канал", CHANNEL_LABELS)}
      {select("relation", "Отношение", RELATION_LABELS)}
      {select("category", "Категория", CATEGORY_LABELS)}
    </div>
  );
});
