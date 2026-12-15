import { AlertTriangle, Bell, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { cn, formatRelativeTime } from "@/shared/lib";
import { Button, EmptyState } from "@/shared/ui";
import type { AppNotification, NotificationType } from "../model/notifications-slice";

const ICON: Record<NotificationType, typeof Info> = {
  success: CheckCircle2,
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
};
const COLOR: Record<NotificationType, string> = {
  success: "text-success",
  info: "text-info",
  warning: "text-warn",
  error: "text-danger",
};

export function BellButton({ unread, open, onClick }: { unread: number; open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-label={unread ? `Уведомления: ${unread} непрочитанных` : "Уведомления"}
      className="relative grid size-9 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-fg"
    >
      <Bell className="size-[18px]" />
      {unread > 0 && (
        <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] leading-4 font-semibold text-white tabular-nums">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}

export function NotificationItem({
  n,
  onOpen,
  onRemove,
}: {
  n: AppNotification;
  onOpen: (n: AppNotification) => void;
  onRemove: (id: string) => void;
}) {
  const Icon = ICON[n.type];
  return (
    <li className={cn("group relative flex gap-3 px-4 py-3 transition hover:bg-surface-2", !n.read && "bg-brand-soft/30")}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", COLOR[n.type])} aria-hidden />
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(n)}>
        <p className={cn("text-sm text-fg", !n.read && "font-semibold")}>{n.title}</p>
        {n.body && <p className="mt-0.5 text-xs text-muted">{n.body}</p>}
        <p className="mt-1 text-[11px] text-muted">{formatRelativeTime(n.createdAt)}</p>
      </button>
      <button
        type="button"
        aria-label="Удалить уведомление"
        onClick={() => onRemove(n.id)}
        className="h-6 rounded p-1 text-muted opacity-0 transition group-hover:opacity-100 hover:bg-border focus:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </li>
  );
}

export function NotificationList({
  items,
  onOpen,
  onRemove,
}: {
  items: AppNotification[];
  onOpen: (n: AppNotification) => void;
  onRemove: (id: string) => void;
}) {
  if (!items.length)
    return <EmptyState icon={<Bell className="size-5" />} title="Уведомлений нет" description="Здесь появятся итоги прогонов экспериментов, ошибки API и запросы на уточнение." />;
  return (
    <ul className="divide-y divide-border">
      {items.map((n) => (
        <NotificationItem key={n.id} n={n} onOpen={onOpen} onRemove={onRemove} />
      ))}
    </ul>
  );
}

export function Toast({ n, onClose, onOpen }: { n: AppNotification; onClose: () => void; onOpen: () => void }) {
  const Icon = ICON[n.type];
  return (
    <div
      role={n.type === "error" ? "alert" : "status"}
      className="pointer-events-auto flex w-80 items-start gap-3 rounded-xl border border-border bg-surface p-3 shadow-lg animate-in"
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", COLOR[n.type])} aria-hidden />
      <button type="button" className="min-w-0 flex-1 text-left" onClick={onOpen}>
        <p className="text-sm font-medium text-fg">{n.title}</p>
        {n.body && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{n.body}</p>}
      </button>
      <Button variant="ghost" size="icon" className="size-6" aria-label="Закрыть" onClick={onClose}>
        <X className="size-3.5" />
      </Button>
    </div>
  );
}
