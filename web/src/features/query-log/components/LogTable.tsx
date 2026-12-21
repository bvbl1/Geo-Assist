import { ArrowDown, ArrowUp } from "lucide-react";
import { RELATION_LABELS } from "@/entities/spatial-intent";
import { CATEGORY_LABELS, cn, countRender } from "@/shared/lib";
import { Badge } from "@/shared/ui";
import { CHANNEL_LABELS, KIND_LABELS, KIND_TONES, type QueryLogRecord, type SortKey, type SortState } from "../model/types";
import { COLUMNS, GRID_COLS, TABLE_HEIGHT } from "./columns";

/*
 * BASELINE (unoptimized) table — deliberately naive, see doc/frontend/performance.md:
 *  - every one of the N rows is in the DOM;
 *  - rows are plain components with inline callbacks, so each parent render re-renders all rows;
 *  - hover is React state (re-renders the whole screen on every mouse move over a row);
 *  - dates are formatted with a fresh Intl formatter on every render.
 */

interface RowProps {
  record: QueryLogRecord;
  dialogSize: number;
  selected: boolean;
  hovered: boolean;
  onSelect: () => void;
  onHover: () => void;
}

function LogRow({ record: r, dialogSize, selected, hovered, onSelect, onHover }: RowProps) {
  countRender("LogRow");
  const at = new Date(r.at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  return (
    <div
      role="row"
      aria-selected={selected}
      tabIndex={0}
      onClick={onSelect}
      onMouseEnter={onHover}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect()}
      className={cn(
        GRID_COLS,
        "h-10 cursor-pointer border-b border-border px-4 text-xs",
        selected ? "bg-brand-soft" : hovered ? "bg-surface-2" : "",
      )}
    >
      <span role="cell" className="tabular-nums text-muted">{at}</span>
      <span role="cell">{CHANNEL_LABELS[r.channel]}</span>
      <span role="cell" className="truncate" title={r.message}>«{r.message}»</span>
      <span role="cell"><Badge tone={KIND_TONES[r.kind]}>{KIND_LABELS[r.kind]}</Badge></span>
      <span role="cell" className="truncate text-muted">{r.relation ? RELATION_LABELS[r.relation] : "—"}</span>
      <span role="cell" className="truncate">{r.category ? CATEGORY_LABELS[r.category] : "—"}</span>
      <span role="cell" className="truncate">{r.anchorName ?? "—"}</span>
      <span role="cell" className="text-right tabular-nums">{r.radiusM != null ? `${r.radiusM} м` : "—"}</span>
      <span role="cell" className="text-right tabular-nums">{r.turn}/{dialogSize}</span>
      <span role="cell" className="text-right tabular-nums">{r.processingMs}</span>
    </div>
  );
}

export function LogHeader({ sort, onSort }: { sort: SortState; onSort: (key: SortKey) => void }) {
  countRender("LogHeader");
  return (
    <div role="row" className={cn(GRID_COLS, "h-9 border-b border-border bg-surface-2/60 px-4 text-xs font-medium text-muted")}>
      {COLUMNS.map((c) => (
        <span key={c.label} role="columnheader" className={c.align === "right" ? "text-right" : ""} aria-sort={c.sort && sort.key === c.sort ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
          {c.sort ? (
            <button type="button" className="inline-flex items-center gap-0.5 hover:text-fg" onClick={() => onSort(c.sort!)}>
              {c.label}
              {sort.key === c.sort && (sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
            </button>
          ) : (
            c.label
          )}
        </span>
      ))}
    </div>
  );
}

export function LogTable({
  rows,
  dialogSizes,
  sort,
  onSort,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
}: {
  rows: QueryLogRecord[];
  dialogSizes: Map<string, number>;
  sort: SortState;
  onSort: (key: SortKey) => void;
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  countRender("LogTable");
  return (
    <div role="table" aria-label="Журнал NL-запросов" aria-rowcount={rows.length} className="overflow-x-auto">
      <div className="min-w-[78rem]">
        <LogHeader sort={sort} onSort={onSort} />
        <div data-testid="log-scroll" className="overflow-y-auto" style={{ height: TABLE_HEIGHT }} onMouseLeave={() => onHover(null)}>
          {rows.map((r) => (
            <LogRow
              key={r.id}
              record={r}
              dialogSize={dialogSizes.get(r.dialogId) ?? 1}
              selected={r.id === selectedId}
              hovered={r.id === hoveredId}
              onSelect={() => onSelect(r.id)}
              onHover={() => onHover(r.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
