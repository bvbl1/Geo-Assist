import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/shared/model/hooks";
import { Button } from "@/shared/ui";
import {
  markAllRead,
  markRead,
  panelToggled,
  removeNotification,
  selectAllNotifications,
  selectPanelOpen,
  selectToasts,
  selectUnreadCount,
  toastDismissed,
  type AppNotification,
} from "../model/notifications-slice";
import { BellButton, NotificationList, Toast } from "../components/NotificationViews";

function useOpenNotification() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  return (n: AppNotification) => {
    dispatch(markRead(n.id));
    dispatch(panelToggled(false));
    if (n.link) navigate(n.link);
  };
}

/** Bell + dropdown panel in the top bar. */
export function NotificationCenter() {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectAllNotifications);
  const unread = useAppSelector(selectUnreadCount);
  const open = useAppSelector(selectPanelOpen);
  const openNotification = useOpenNotification();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && dispatch(panelToggled(false));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dispatch(panelToggled(false));
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, dispatch]);

  return (
    <div className="relative" ref={ref}>
      <BellButton unread={unread} open={open} onClick={() => dispatch(panelToggled())} />
      {open && (
        <div
          role="dialog"
          aria-label="Уведомления"
          className="absolute right-0 z-50 mt-2 w-[min(380px,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-border bg-surface shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="text-sm font-semibold">Уведомления</span>
            <Button variant="ghost" size="sm" disabled={!unread} onClick={() => dispatch(markAllRead())}>
              Прочитать все
            </Button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            <NotificationList
              items={items.slice(0, 8)}
              onOpen={openNotification}
              onRemove={(id) => dispatch(removeNotification(id))}
            />
          </div>
          <Link
            to="/notifications"
            onClick={() => dispatch(panelToggled(false))}
            className="block border-t border-border px-4 py-2.5 text-center text-xs font-medium text-brand hover:bg-surface-2"
          >
            Все уведомления
          </Link>
        </div>
      )}
    </div>
  );
}

/** Transient toasts; each disappears after a few seconds. */
export function Toaster() {
  const dispatch = useAppDispatch();
  const toasts = useAppSelector(selectToasts);
  const openNotification = useOpenNotification();
  useEffect(() => {
    const timers = toasts.map((t) => setTimeout(() => dispatch(toastDismissed(t.id)), t.type === "error" ? 8000 : 5000));
    return () => timers.forEach(clearTimeout);
  }, [toasts, dispatch]);
  return (
    <div className="pointer-events-none fixed right-4 bottom-20 z-[1000] flex flex-col gap-2 md:bottom-4" aria-live="polite">
      {toasts.map((t) => (
        <Toast key={t.id} n={t} onClose={() => dispatch(toastDismissed(t.id))} onOpen={() => { dispatch(toastDismissed(t.id)); openNotification(t); }} />
      ))}
    </div>
  );
}
