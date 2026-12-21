import type { SortKey } from "../model/types";

/** Shared CSS grid template: header and rows line up without a <table> (needed for virtualization). */
export const GRID_COLS =
  "grid grid-cols-[8.5rem_6rem_minmax(16rem,1fr)_7rem_6.5rem_7.5rem_9rem_5rem_4.5rem_5.5rem] items-center gap-x-3";

export const ROW_HEIGHT = 40;
export const TABLE_HEIGHT = 560;

export const COLUMNS: { label: string; sort?: SortKey; align?: "right" }[] = [
  { label: "Время", sort: "at" },
  { label: "Канал" },
  { label: "Сообщение" },
  { label: "Результат", sort: "kind" },
  { label: "Отношение" },
  { label: "Категория", sort: "category" },
  { label: "Ориентир", sort: "anchorName" },
  { label: "Радиус", sort: "radiusM", align: "right" },
  { label: "Реплика", sort: "turn", align: "right" },
  { label: "Время, мс", sort: "processingMs", align: "right" },
];
