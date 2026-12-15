import { Braces, History } from "lucide-react";
import {
  SLOT_LABELS,
  SourceBadge,
  describeIntent,
  describeValue,
  type SlotDiff,
  type SpatialIntent,
} from "@/entities/spatial-intent";
import { cn } from "@/shared/lib";
import { Badge, Card, CardHeader, EmptyState } from "@/shared/ui";
import { useState } from "react";

const CHANGE_STYLE: Record<SlotDiff["change"], { label: string; cls: string } | null> = {
  added: { label: "добавлено", cls: "text-success" },
  changed: { label: "изменено", cls: "text-warn" },
  removed: { label: "отменено", cls: "text-danger" },
  kept: null,
};

/**
 * Presenter for the spatial intent: per-slot value, source of the constraint and
 * what changed compared with the previous version. Also a version timeline.
 */
export function IntentInspector({
  intent,
  diff,
  versions,
  selectedVersion,
  isLatest,
  onSelectVersion,
}: {
  intent: SpatialIntent;
  diff: SlotDiff[];
  versions: number[];
  selectedVersion: number;
  isLatest: boolean;
  onSelectVersion: (v: number | null) => void;
}) {
  const [showJson, setShowJson] = useState(false);
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Пространственное намерение"
        description={describeIntent(intent)}
        actions={
          <button
            type="button"
            onClick={() => setShowJson((v) => !v)}
            aria-pressed={showJson}
            className={cn("rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg", showJson && "bg-surface-2 text-fg")}
            title="Показать JSON"
            aria-label="Показать JSON намерения"
          >
            <Braces className="size-4" />
          </button>
        }
      />
      {intent.version === 0 ? (
        <EmptyState className="py-6" title="Пока пусто" description="Намерение появится после первого сообщения." />
      ) : showJson ? (
        <pre className="max-h-72 overflow-auto bg-surface-2 p-3 font-mono text-[11px] leading-relaxed">
          {JSON.stringify(intent, null, 2)}
        </pre>
      ) : (
        <dl className="divide-y divide-border">
          {diff.map((d) => {
            const c = d.after;
            const change = CHANGE_STYLE[d.change];
            return (
              <div key={d.slot} className="grid grid-cols-[110px_1fr] items-center gap-2 px-4 py-2">
                <dt className="text-xs text-muted">{SLOT_LABELS[d.slot]}</dt>
                <dd className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm">
                  {c ? (
                    <>
                      <span className="font-medium">{describeValue(d.slot, c.value)}</span>
                      <SourceBadge source={c.source} />
                    </>
                  ) : d.change === "removed" && d.before ? (
                    <span className="text-muted line-through">{describeValue(d.slot, d.before.value)}</span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                  {change && <span className={cn("text-[11px] font-medium", change.cls)}>{change.label}</span>}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {versions.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-border px-4 py-2">
          <History className="size-3.5 shrink-0 text-muted" aria-hidden />
          <span className="mr-1 shrink-0 text-[11px] text-muted">Версии:</span>
          {versions.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onSelectVersion(v === versions.at(-1) ? null : v)}
              aria-pressed={v === selectedVersion}
              className={cn(
                "shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums transition",
                v === selectedVersion ? "bg-brand text-brand-fg" : "bg-surface-2 text-muted hover:text-fg",
              )}
            >
              v{v}
            </button>
          ))}
          {!isLatest && <Badge tone="info" className="ml-auto">просмотр истории</Badge>}
        </div>
      )}
    </Card>
  );
}
