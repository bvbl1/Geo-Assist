import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { countRender } from "@/shared/lib";

export interface HistogramBin {
  bucket: string;
  count: number;
}

/** Interpreter latency distribution (recharts — ~100 KB gzip of vendor code). */
export default function LatencyHistogram({ bins }: { bins: HistogramBin[] }) {
  countRender("LatencyHistogram");
  return (
    <ResponsiveContainer width="100%" height={150}>
      <BarChart data={bins} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="bucket" stroke="var(--muted)" fontSize={10} tickLine={false} axisLine={false} />
        <YAxis stroke="var(--muted)" fontSize={10} tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
          cursor={{ fill: "var(--surface-2)" }}
        />
        <Bar dataKey="count" name="Записей" fill="var(--series-1)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
