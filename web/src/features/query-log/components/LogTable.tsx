import { memo, useCallback } from "react";
import { List, type RowComponentProps } from "react-window";
import { ArrowDown, ArrowUp } from "lucide-react";
import { RELATION_LABELS } from "@/entities/spatial-intent";
import { CATEGORY_LABELS, cn, countRender } from "@/shared/lib";
import { Badge } from "@/shared/ui";
import type { PreparedRecord } from "../model/log-model";
import { CHANNEL_LABELS, KIND_LABELS, KIND_TONES, type SortKey, type SortState } from "../model/types";
import { COLUMNS, GRID_COLS, ROW_HEIGHT, TABLE_HEIGHT } from "./columns";

/*
 * OPTIMIZED table:
 *  - virtualization (react-window `List`): only the ~15 visible rows + overscan are in the DOM;
 *  - `LogRow` (cell contents) is React.memo and depends only on its record, so selecting a
 *    row re-renders no row contents — only the lightweight positioned slots;
 *  - hover is pure CSS; date labels and dialog sizes are precomputed once per dataset.
 */

interface RowProps {
  record: PreparedRecord;
  dialogSize: number;
}

/** Cell contents. Depends only on the record, so selection/hover never re-render it. */
const LogRow = memo(function LogRow({ record: r, dialogSize }: RowProps) {
  countRender("LogRow");
  return (
    <>
      <span role="cell" className="tabular-nums text-muted">{r.atLabel}</span>
      <span role="cell">{CHANNEL_LABELS[r.channel]}</span>
      <span role="cell" className="truncate" title={r.message}>«{r.message}»</span>
      <span role="cell"><Badge tone={KIND_TONES[r.kind]}>{KIND_LABELS[r.kind]}</Badge></span>
      <span role="cell" className="truncate text-muted">{r.relation ? RELATION_LABELS[r.relation] : "—"}</span>
      <span role="cell" className="truncate">{r.category ? CATEGORY_LABELS[r.category] : "—"}</span>
      <span role="cell" className="truncate">{r.anchorName ?? "—"}</span>
      <span role="cell" className="text-right tabular-nums">{r.radiusM != null ? `${r.radiusM} м` : "—"}</span>
      <span role="cell" className="text-right tabular-nums">{r.turn}/{dialogSize}</span>
      <span role="cell" className="text-right tabular-nums">{r.processingMs}</span>
    </>
  );
});

interface ListData {
  rows: PreparedRecord[];
  dialogSizes: Map<string, number>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** Positioned slot rendered by react-window; delegates content to the memoized LogRow. */
function RowSlot({ index, style, rows, dialogSizes, selectedId, onSelect }: RowComponentProps<ListData>) {
  countRender("RowSlot");
  const r = rows[index]!;
  const selected = r.id === selectedId;
  return (
    <div
      role="row"
      aria-rowindex={index + 2}
      aria-selected={selected}
      tabIndex={0}
      style={style}
      onClick={() => onSelect(r.id)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(r.id)}
      className={cn(
        GRID_COLS,
        "cursor-pointer border-b border-border px-4 text-xs",
        selected ? "bg-brand-soft" : "hover:bg-surface-2",
      )}
    >
      <LogRow record={r} dialogSize={dialogSizes.get(r.dialogId) ?? 1} />
    </div>
  );
}

export const LogHeader = memo(function LogHeader({ sort, onSort }: { sort: SortState; onSort: (key: SortKey) => void }) {
  countRender("LogHeader");
  return (
    <div role="row" aria-rowindex={1} className={cn(GRID_COLS, "h-9 border-b border-border bg-surface-2/60 px-4 text-xs font-medium text-muted")}>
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
});

export const LogTable = memo(function LogTable({
  rows,
  dialogSizes,
  sort,
  onSort,
  selectedId,
  onSelect,
}: {
  rows: PreparedRecord[];
  dialogSizes: Map<string, number>;
  sort: SortState;
  onSort: (key: SortKey) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  countRender("LogTable");
  const rowKey = useCallback((index: number, data: ListData) => data.rows[index]!.id, []);
  return (
    <div role="table" aria-label="Журнал NL-запросов" aria-rowcount={rows.length + 1} className="overflow-x-auto">
      <div className="min-w-[78rem]">
        <LogHeader sort={sort} onSort={onSort} />
        <List
          data-testid="log-scroll"
          rowComponent={RowSlot}
          rowCount={rows.length}
          rowHeight={ROW_HEIGHT}
          rowKey={rowKey}
          rowProps={{ rows, dialogSizes, selectedId, onSelect }}
          overscanCount={6}
          style={{ height: TABLE_HEIGHT }}
        />
      </div>
    </div>
  );
});
