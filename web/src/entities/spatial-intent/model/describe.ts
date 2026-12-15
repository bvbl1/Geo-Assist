import { formatDistance } from "@/shared/lib";
import type { ConstraintSource, Relation, Slot, SpatialIntent, TargetSpec, AnchorSpec } from "./types";

export const SLOT_LABELS: Record<Slot, string> = {
  target: "Что ищем",
  anchor: "Опорный объект",
  relation: "Отношение",
  distance: "Расстояние",
  limit: "Количество",
};

export const RELATION_LABELS: Record<Relation, string> = {
  near: "рядом с",
  within: "в пределах",
  nearest: "ближайшие к",
};

export const SOURCE_LABELS: Record<ConstraintSource, string> = {
  current: "из сообщения",
  dialog: "из контекста",
  clarification: "из уточнения",
  default: "по умолчанию",
};

export function describeValue(slot: Slot, value: unknown): string {
  switch (slot) {
    case "target":
      return (value as TargetSpec).label;
    case "anchor":
      return (value as AnchorSpec).name;
    case "relation":
      return RELATION_LABELS[value as Relation];
    case "distance":
      return formatDistance(value as number);
    case "limit":
      return String(value);
  }
}

/** One-line natural-language rendering, e.g. "кафе · в пределах 500 м от AITU". */
export function describeIntent(intent: SpatialIntent | null): string {
  if (!intent || (!intent.target && !intent.anchor)) return "Намерение не определено";
  const parts: string[] = [intent.target?.value.label ?? "что-то"];
  const rel = intent.relation?.value;
  const anchor = intent.anchor?.value.name ?? "…";
  if (rel === "within" && intent.distance) parts.push(`в пределах ${formatDistance(intent.distance.value)} от ${anchor}`);
  else if (rel === "nearest") parts.push(`${intent.limit?.value ?? 5} ближайших к ${anchor}`);
  else parts.push(`рядом с ${anchor}`);
  return parts.join(" · ");
}
