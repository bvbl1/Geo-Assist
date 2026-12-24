import { X } from "lucide-react";
import { RELATION_LABELS, SLOT_LABELS } from "@/entities/spatial-intent";
import { ASTANA_CENTER } from "@/shared/config/env";
import { CATEGORY_LABELS, countRender, formatDateTime } from "@/shared/lib";
import { Badge, Button, Card, MapView } from "@/shared/ui";
import { CHANNEL_LABELS, KIND_LABELS, KIND_TONES, type QueryLogRecord } from "../model/types";

/**
 * Selected record: parsed intent, the whole dialog and the anchor on a map.
 * Loaded lazily (first row selection); Leaflet is a second lazy chunk behind the
 * shared `MapView` wrapper.
 */
export default function LogDetails({
  record: r,
  dialog,
  onClose,
  onSelect,
}: {
  record: QueryLogRecord;
  dialog: QueryLogRecord[];
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  countRender("LogDetails");
  const anchor = r.anchorLat != null && r.anchorLon != null ? { latitude: r.anchorLat, longitude: r.anchorLon } : null;
  const rows: [string, string][] = [
    ["Канал", CHANNEL_LABELS[r.channel]],
    ["Пользователь", r.userId],
    ["Время", formatDateTime(r.at) ?? "—"],
    ["Отношение", r.relation ? RELATION_LABELS[r.relation] : "—"],
    ["Категория", (r.category && CATEGORY_LABELS[r.category]) ?? "—"],
    ["Ориентир", r.anchorName ?? "—"],
    ["Радиус / лимит", r.radiusM != null ? `${r.radiusM} м / ${r.limit}` : "—"],
    ["Уточняемый слот", r.clarificationSlot ? SLOT_LABELS[r.clarificationSlot] : "—"],
    ["Время обработки", `${r.processingMs} мс`],
  ];
  return (
    <Card className="p-4" aria-label="Детали записи">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted">{r.id} · {r.dialogId}, реплика {r.turn}</p>
          <p className="mt-1 font-medium">«{r.message}»</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Закрыть" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>
      <Badge tone={KIND_TONES[r.kind]}>{KIND_LABELS[r.kind]}</Badge>
      <dl className="mt-3 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 mb-1.5 text-xs font-medium text-muted">Диалог ({dialog.length} реплик)</p>
      <ol className="space-y-1 text-xs">
        {dialog.map((d) => (
          <li key={d.id}>
            <button
              type="button"
              onClick={() => onSelect(d.id)}
              className={d.id === r.id ? "font-semibold text-brand" : "text-left hover:text-brand"}
            >
              {d.turn}. «{d.message}» → {KIND_LABELS[d.kind]}
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-4">
        <MapView
          center={anchor ?? ASTANA_CENTER}
          markers={[]}
          anchor={anchor && r.anchorName ? { ...anchor, label: r.anchorName } : undefined}
          circle={anchor && r.radiusM ? { ...anchor, radiusM: r.radiusM } : undefined}
          fitKey={r.id}
          className="h-56 rounded-lg"
        />
      </div>
    </Card>
  );
}
