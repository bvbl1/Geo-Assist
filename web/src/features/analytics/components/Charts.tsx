import { useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Table2 } from "lucide-react";
import { formatPercent } from "@/shared/lib";
import { Card, CardHeader, EmptyState } from "@/shared/ui";

/* Chart presenters. Colours are CSS custom properties (--series-N), validated with
 * the dataviz palette checker for light and dark surfaces; every chart has a table
 * view because some light-mode series sit below 3:1 contrast. */

const AXIS = { stroke: "var(--muted)", fontSize: 11, tickLine: false, axisLine: false } as const;
const GRID = <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />;
const TOOLTIP_STYLE = {
  contentStyle: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 12,
    color: "var(--fg)",
  },
  labelStyle: { color: "var(--fg)", fontWeight: 600 },
  itemStyle: { color: "var(--fg)" },
  cursor: { fill: "var(--surface-2)", stroke: "var(--border)" },
};

export interface Column<T> {
  key: keyof T;
  label: string;
  format?: (v: T[keyof T]) => ReactNode;
}

/** Card with a chart/table toggle (the table is the accessible view of the data). */
export function ChartCard<T extends object>({
  title,
  description,
  rows,
  columns,
  legend,
  children,
  height = 220,
}: {
  title: string;
  description?: string;
  rows: T[];
  columns: Column<T>[];
  legend?: ReactNode;
  children: ReactNode;
  height?: number;
}) {
  const [table, setTable] = useState(false);
  const empty = rows.length === 0;
  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader
        title={title}
        description={description}
        actions={
          <button
            type="button"
            onClick={() => setTable((t) => !t)}
            aria-pressed={table}
            aria-label={table ? "Показать график" : "Показать таблицу"}
            title={table ? "График" : "Таблица"}
            className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg"
          >
            {table ? <BarChart3 className="size-4" /> : <Table2 className="size-4" />}
          </button>
        }
      />
      {empty ? (
        <EmptyState className="py-8" title="Нет данных за период" />
      ) : table ? (
        <div className="overflow-auto" style={{ maxHeight: height + 40 }}>
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface-2 text-left text-muted">
              <tr>{columns.map((c) => <th key={String(c.key)} className="px-4 py-1.5 font-medium">{c.label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r, i) => (
                <tr key={i}>
                  {columns.map((c) => (
                    <td key={String(c.key)} className="px-4 py-1.5 tabular-nums">
                      {c.format ? c.format(r[c.key]) : String(r[c.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-2 pt-3 pb-2">
          {legend && <div className="mb-2 flex flex-wrap gap-3 px-2 text-xs text-muted">{legend}</div>}
          <div style={{ height }}>{children}</div>
        </div>
      )}
    </Card>
  );
}

export function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2.5 rounded-sm" style={{ background: color }} aria-hidden /> {label}
    </span>
  );
}

const shortDate = (d: string) => new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

export const OUTCOME_SERIES = [
  { key: "query", label: "Исполнено", color: "var(--series-1)" },
  { key: "clarification", label: "Уточнение", color: "var(--series-2)" },
  { key: "unsupported", label: "Не распознано", color: "var(--series-3)" },
] as const;

export function TurnsByDayChart({ data }: { data: { date: string; query: number; clarification: number; unsupported: number }[] }) {
  return (
    <ResponsiveContainer>
      <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
        {GRID}
        <XAxis dataKey="date" tickFormatter={shortDate} {...AXIS} minTickGap={16} />
        <YAxis allowDecimals={false} {...AXIS} />
        <Tooltip {...TOOLTIP_STYLE} labelFormatter={(l) => shortDate(String(l))} />
        {OUTCOME_SERIES.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            stackId="a"
            fill={s.color}
            stroke="var(--surface)"
            strokeWidth={1}
            radius={i === OUTCOME_SERIES.length - 1 ? [4, 4, 0, 0] : 0}
            maxBarSize={22}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function AccuracyChart({ data }: { data: { label: string; accuracy: number }[] }) {
  return (
    <ResponsiveContainer>
      <LineChart data={data} margin={{ top: 12, right: 16, bottom: 0, left: -12 }}>
        {GRID}
        <XAxis dataKey="label" {...AXIS} />
        <YAxis domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} {...AXIS} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatPercent(Number(v)), "Точность"]} />
        <Line
          type="monotone"
          dataKey="accuracy"
          name="Точность"
          stroke="var(--series-1)"
          strokeWidth={2}
          dot={{ r: 4, fill: "var(--series-1)", stroke: "var(--surface)", strokeWidth: 2 }}
          activeDot={{ r: 6, stroke: "var(--surface)", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Horizontal single-series bar chart for rankings / distributions. */
type Row = Record<string, string | number>;

export function HBarChart({ data, labelKey, valueKey, label }: { data: Row[]; labelKey: string; valueKey: string; label: string }) {
  return (
    <ResponsiveContainer>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" horizontal={false} />
        <XAxis type="number" allowDecimals={false} {...AXIS} />
        <YAxis type="category" dataKey={labelKey} width={120} {...AXIS} />
        <Tooltip {...TOOLTIP_STYLE} />
        <Bar dataKey={valueKey} name={label} fill="var(--series-1)" radius={[0, 4, 4, 0]} maxBarSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ColumnChart({ data, labelKey, valueKey, label }: { data: Row[]; labelKey: string; valueKey: string; label: string }) {
  return (
    <ResponsiveContainer>
      <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
        {GRID}
        <XAxis dataKey={labelKey} {...AXIS} />
        <YAxis allowDecimals={false} {...AXIS} />
        <Tooltip {...TOOLTIP_STYLE} />
        <Bar dataKey={valueKey} name={label} fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  );
}
