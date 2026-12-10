import type { ReactNode } from "react";
import { BookOpen, Coffee, Landmark, Laptop, MapPin, Trees } from "lucide-react";
import { CATEGORY_LABELS, cn } from "@/shared/lib";
import { Badge } from "@/shared/ui";
import type { CategoryCode, Place } from "../model/types";

const ICONS: Record<CategoryCode, typeof Coffee> = {
  cafe: Coffee,
  park: Trees,
  library: BookOpen,
  coworking: Laptop,
  attraction: Landmark,
};

export function CategoryIcon({ category, className }: { category: CategoryCode; className?: string }) {
  const Icon = ICONS[category] ?? MapPin;
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand", className)}>
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

/** Presenter: one place in a list. Knows nothing about where the data comes from. */
export function PlaceRow({
  place,
  distance,
  rank,
  active,
  onSelect,
  trailing,
}: {
  place: Place;
  distance?: string;
  rank?: number;
  active?: boolean;
  onSelect?: (id: string) => void;
  trailing?: ReactNode;
}) {
  return (
    <li>
      <div
        className={cn(
          "group flex w-full items-center gap-3 px-4 py-3 text-left transition",
          onSelect && "cursor-pointer hover:bg-surface-2",
          active && "bg-brand-soft/60",
        )}
        onClick={() => onSelect?.(place.id)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect?.(place.id)}
        role={onSelect ? "button" : undefined}
        tabIndex={onSelect ? 0 : undefined}
        aria-pressed={onSelect ? active : undefined}
      >
        {rank !== undefined ? (
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-sm font-semibold text-muted tabular-nums">
            {rank}
          </span>
        ) : (
          <CategoryIcon category={place.category} />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-fg">{place.name}</p>
          <p className="truncate text-xs text-muted">{place.address}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <Badge tone="brand">{CATEGORY_LABELS[place.category]}</Badge>
            {place.tags
              .filter((t) => t !== "demo")
              .map((t) => (
                <Badge key={t}>{t}</Badge>
              ))}
          </div>
        </div>
        {distance && <span className="shrink-0 text-xs font-medium text-muted tabular-nums">{distance}</span>}
        {trailing}
      </div>
    </li>
  );
}
