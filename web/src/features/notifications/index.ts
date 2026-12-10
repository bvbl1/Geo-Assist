/** Public API of the `notifications` feature. Other features never import it —
 *  the app layer maps their events to `notify(...)` (see app/listeners.ts). */
export {
  notificationsSlice,
  notify,
  notificationsRestored,
  selectUnreadCount,
  type AppNotification,
  type NotifyPayload,
} from "./model/notifications-slice";
export { registerNotificationListeners, loadNotifications } from "./model/listeners";
export { NotificationCenter, Toaster } from "./containers/NotificationCenter";
