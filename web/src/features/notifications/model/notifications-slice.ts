import { createEntityAdapter, createSelector, createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";

export type NotificationType = "success" | "info" | "warning" | "error";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body?: string;
  /** In-app route to open when the notification is clicked. */
  link?: string;
  createdAt: number;
  read: boolean;
}

export interface NotifyPayload {
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
  /** Also show as a transient toast (default true). */
  toast?: boolean;
}

const adapter = createEntityAdapter<AppNotification>({
  sortComparer: (a, b) => b.createdAt - a.createdAt,
});

const MAX_STORED = 50;

export const notificationsSlice = createSlice({
  name: "notifications",
  initialState: adapter.getInitialState({ panelOpen: false, toastIds: [] as string[] }),
  reducers: {
    notify: {
      // `prepare` keeps the reducer pure: id and timestamp are produced here.
      prepare: (p: NotifyPayload) => ({
        payload: { ...p, id: nanoid(), createdAt: Date.now() },
      }),
      reducer: (state, { payload }: PayloadAction<NotifyPayload & { id: string; createdAt: number }>) => {
        const { toast = true, ...n } = payload;
        adapter.addOne(state, { ...n, read: false });
        if (toast) state.toastIds = [...state.toastIds, n.id].slice(-4);
        const overflow = state.ids.slice(MAX_STORED);
        if (overflow.length) adapter.removeMany(state, overflow);
      },
    },
    markRead: (state, { payload }: PayloadAction<string>) =>
      void adapter.updateOne(state, { id: payload, changes: { read: true } }),
    markAllRead: (state) =>
      void adapter.updateMany(state, state.ids.map((id) => ({ id, changes: { read: true } }))),
    removeNotification: (state, { payload }: PayloadAction<string>) => {
      adapter.removeOne(state, payload);
      state.toastIds = state.toastIds.filter((id) => id !== payload);
    },
    clearAll: (state) => {
      adapter.removeAll(state);
      state.toastIds = [];
    },
    toastDismissed: (state, { payload }: PayloadAction<string>) =>
      void (state.toastIds = state.toastIds.filter((id) => id !== payload)),
    panelToggled: (state, { payload }: PayloadAction<boolean | undefined>) =>
      void (state.panelOpen = payload ?? !state.panelOpen),
    notificationsRestored: (state, { payload }: PayloadAction<AppNotification[]>) =>
      void adapter.setAll(state, payload.slice(0, MAX_STORED)),
  },
});

export const {
  notify,
  markRead,
  markAllRead,
  removeNotification,
  clearAll,
  toastDismissed,
  panelToggled,
  notificationsRestored,
} = notificationsSlice.actions;

type Root = { notifications: ReturnType<typeof notificationsSlice.reducer> };

const selectState = (s: Root) => s.notifications;
export const { selectAll: selectAllNotifications, selectById: selectNotificationById } =
  adapter.getSelectors(selectState);

export const selectUnreadCount = createSelector([selectAllNotifications], (all) => all.filter((n) => !n.read).length);
export const selectPanelOpen = (s: Root) => s.notifications.panelOpen;
export const selectToasts = createSelector(
  [(s: Root) => s.notifications.toastIds, (s: Root) => s.notifications.entities],
  (ids, entities) => ids.map((id) => entities[id]).filter((n): n is AppNotification => Boolean(n)),
);
