import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/shared/model/hooks";
import { useDocumentTitle } from "@/shared/hooks";
import { Button, Card, PageHeader, SegmentedControl } from "@/shared/ui";
import { useState } from "react";
import {
  clearAll,
  markAllRead,
  markRead,
  removeNotification,
  selectAllNotifications,
  selectUnreadCount,
} from "../model/notifications-slice";
import { NotificationList } from "../components/NotificationViews";

export function NotificationsPage() {
  useDocumentTitle("Уведомления");
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const all = useAppSelector(selectAllNotifications);
  const unread = useAppSelector(selectUnreadCount);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const items = filter === "unread" ? all.filter((n) => !n.read) : all;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Уведомления"
        description="События других модулей: модуль уведомлений подписан на них через listener middleware и ничего не импортирует из этих модулей."
        actions={
          <>
            <Button variant="outline" size="sm" disabled={!unread} onClick={() => dispatch(markAllRead())}>
              Прочитать все
            </Button>
            <Button variant="ghost" size="sm" disabled={!all.length} onClick={() => dispatch(clearAll())}>
              Очистить
            </Button>
          </>
        }
      />
      <div className="mb-3">
        <SegmentedControl
          label="Фильтр уведомлений"
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `Все (${all.length})` },
            { value: "unread", label: `Непрочитанные (${unread})` },
          ]}
        />
      </div>
      <Card className="overflow-hidden">
        <NotificationList
          items={items}
          onOpen={(n) => {
            dispatch(markRead(n.id));
            if (n.link) navigate(n.link);
          }}
          onRemove={(id) => dispatch(removeNotification(id))}
        />
      </Card>
    </div>
  );
}
