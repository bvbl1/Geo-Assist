import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Crosshair, Heart, Search, Star, X } from "lucide-react";
import type { Category, Place } from "@/entities/place";
import { PlaceRow } from "@/entities/place";
import { cn } from "@/shared/lib";
import { Button, Field, Input, Select } from "@/shared/ui";
import type { ExploreFilters } from "../model/filters";

/* ---------------- Filters (presenter) ---------------- */
export function FiltersPanel({
  filters,
  categories,
  onChange,
  onReset,
}: {
  filters: ExploreFilters;
  categories: Category[];
  onChange: (patch: Partial<ExploreFilters>) => void;
  onReset: () => void;
}) {
  const [q, setQ] = useState(filters.q);
  useEffect(() => {
    setQ(filters.q);
  }, [filters.q]);
  const toggleTag = (t: string) =>
    onChange({ tags: filters.tags.includes(t) ? filters.tags.filter((x) => x !== t) : [...filters.tags, t] });
  return (
    <div className="space-y-3 p-4">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          onChange({ q });
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input
            aria-label="Начало названия"
            placeholder="Начало названия, например «Астана»"
            className="pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Button type="submit">Найти</Button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label="Категория"
          className="h-8 w-auto text-xs"
          value={filters.category}
          onChange={(e) => onChange({ category: e.target.value as ExploreFilters["category"] })}
        >
          <option value="">Все категории</option>
          {categories.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </Select>
        {["wifi", "quiet", "outdoor"].map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={filters.tags.includes(t)}
            onClick={() => toggleTag(t)}
            className={cn(
              "h-8 rounded-lg border px-2.5 text-xs font-medium transition",
              filters.tags.includes(t) ? "border-brand bg-brand-soft text-brand" : "border-border text-muted hover:text-fg",
            )}
          >
            #{t}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={filters.geo}
          onClick={() => onChange({ geo: !filters.geo })}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition",
            filters.geo ? "border-brand bg-brand-soft text-brand" : "border-border text-muted hover:text-fg",
          )}
        >
          <Crosshair className="size-3.5" /> Рядом с точкой
        </button>
        <Button variant="ghost" size="sm" onClick={onReset}>
          <X className="size-3.5" /> Сбросить
        </Button>
      </div>
      {filters.geo && (
        <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-2 p-3">
          <Field label="Широта">
            {(p) => (
              <Input {...p} className="h-8 text-xs" type="number" step="0.0001" defaultValue={filters.latitude} key={filters.latitude}
                onBlur={(e) => onChange({ latitude: Number(e.target.value) })} />
            )}
          </Field>
          <Field label="Долгота">
            {(p) => (
              <Input {...p} className="h-8 text-xs" type="number" step="0.0001" defaultValue={filters.longitude} key={filters.longitude}
                onBlur={(e) => onChange({ longitude: Number(e.target.value) })} />
            )}
          </Field>
          <Field label="Радиус, м">
            {(p) => (
              <Input {...p} className="h-8 text-xs" type="number" min={1} max={50000} step={100} defaultValue={filters.radius} key={filters.radius}
                onBlur={(e) => onChange({ radius: Number(e.target.value) || filters.radius })} />
            )}
          </Field>
          <p className="col-span-3 text-[11px] text-muted">Подсказка: кликните по карте, чтобы перенести точку поиска.</p>
        </div>
      )}
    </div>
  );
}

/* ---------------- Results (presenter) ---------------- */
export function ResultsList({
  places,
  activeId,
  formatDistance,
  onSelect,
}: {
  places: Place[];
  activeId: string | null;
  formatDistance: (m: number | null) => string;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="divide-y divide-border">
      {places.map((p) => (
        <PlaceRow key={p.id} place={p} active={p.id === activeId} distance={formatDistance(p.distance_m)} onSelect={onSelect} />
      ))}
    </ul>
  );
}

export function Pager({
  page,
  hasMore,
  fetching,
  onPage,
}: {
  page: number;
  hasMore: boolean;
  fetching: boolean;
  onPage: (page: number) => void;
}) {
  return (
    <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
      <Button variant="ghost" size="sm" disabled={page <= 1 || fetching} onClick={() => onPage(page - 1)}>
        <ChevronLeft className="size-4" /> Назад
      </Button>
      <span className="text-xs text-muted tabular-nums">Страница {page}</span>
      <Button variant="ghost" size="sm" disabled={!hasMore || fetching} onClick={() => onPage(page + 1)}>
        Далее <ChevronRight className="size-4" />
      </Button>
    </div>
  );
}

/* ---------------- Place actions (presenters) ---------------- */
export function FavoriteButton({ active, pending, onToggle }: { active: boolean; pending?: boolean; onToggle: () => void }) {
  return (
    <Button variant={active ? "primary" : "outline"} onClick={onToggle} disabled={pending} aria-pressed={active}>
      <Heart className={cn("size-4", active && "fill-current")} />
      {active ? "В избранном" : "В избранное"}
    </Button>
  );
}

export function RatingStars({ value, onRate, disabled }: { value: number | null; onRate: (v: number | null) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Оценка">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} из 5`}
          disabled={disabled}
          onClick={() => onRate(value === n ? null : n)}
          className="rounded p-0.5 text-warn transition hover:scale-110 disabled:opacity-50"
        >
          <Star className={cn("size-5", value !== null && n <= value ? "fill-current" : "text-border")} />
        </button>
      ))}
      {value !== null && <span className="ml-1 text-xs text-muted">{value}/5</span>}
    </div>
  );
}
