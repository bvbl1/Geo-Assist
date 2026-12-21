import type { CategoryCode } from "@/entities/place";
import type { Relation, Slot } from "@/entities/spatial-intent";

/** One interpreter call: an NL message from a messenger dialog and what the interpreter made of it. */
export interface QueryLogRecord {
  id: string;
  at: string;
  dialogId: string;
  turn: number;
  userId: string;
  channel: "telegram" | "web" | "experiment";
  message: string;
  kind: "query" | "clarification" | "unsupported";
  relation: Relation | null;
  category: CategoryCode | null;
  anchorId: string | null;
  anchorName: string | null;
  anchorLat: number | null;
  anchorLon: number | null;
  radiusM: number | null;
  limit: number | null;
  clarificationSlot: Slot | null;
  processingMs: number;
  resultCount: number | null;
}

export type Kind = QueryLogRecord["kind"];
export type Channel = QueryLogRecord["channel"];

export interface LogFilters {
  search: string;
  kind: Kind | "all";
  channel: Channel | "all";
  relation: Relation | "all";
  category: CategoryCode | "all";
}

export const EMPTY_FILTERS: LogFilters = { search: "", kind: "all", channel: "all", relation: "all", category: "all" };

export type SortKey = "at" | "processingMs" | "kind" | "category" | "anchorName" | "turn" | "radiusM";
export interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

export const KIND_LABELS: Record<Kind, string> = {
  query: "Запрос",
  clarification: "Уточнение",
  unsupported: "Не распознан",
};
export const KIND_TONES: Record<Kind, "success" | "warning" | "danger"> = {
  query: "success",
  clarification: "warning",
  unsupported: "danger",
};
export const CHANNEL_LABELS: Record<Channel, string> = {
  telegram: "Telegram",
  web: "Web",
  experiment: "Эксперимент",
};

/** Number of records the screen asks for (≥ 2,000 required by the assignment). */
export const LOG_SIZE = 5000;
