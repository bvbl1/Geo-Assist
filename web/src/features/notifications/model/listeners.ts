import type { TypedStartListening } from "@reduxjs/toolkit";
import type { KeyValueStorage } from "@/shared/services";
import { notificationsSlice, selectAllNotifications, type AppNotification } from "./notifications-slice";

type Root = { notifications: ReturnType<typeof notificationsSlice.reducer> };
const KEY = "notifications";

export function loadNotifications(storage: KeyValueStorage): AppNotification[] {
  return storage.get<AppNotification[]>(KEY) ?? [];
}

/** Persists the notification list (debounced) whenever it changes. */
export function registerNotificationListeners(
  startListening: TypedStartListening<Root>,
  { storage }: { storage: KeyValueStorage },
) {
  startListening({
    predicate: (action, current, previous) =>
      action.type.startsWith(notificationsSlice.name + "/") &&
      current.notifications.entities !== previous.notifications.entities,
    effect: async (_action, api) => {
      api.cancelActiveListeners();
      await api.delay(300);
      storage.set(KEY, selectAllNotifications(api.getState()));
    },
  });
}
