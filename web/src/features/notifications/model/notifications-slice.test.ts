import { notificationsSlice, notify, markAllRead, removeNotification, selectToasts, selectUnreadCount } from "./notifications-slice";

const reduce = (actions: Parameters<typeof notificationsSlice.reducer>[1][]) =>
  actions.reduce(notificationsSlice.reducer, notificationsSlice.getInitialState());

describe("notifications slice", () => {
  it("adds a notification as unread toast, newest first", () => {
    const state = reduce([notify({ type: "info", title: "first" }), notify({ type: "success", title: "second" })]);
    const root = { notifications: state };
    expect(selectUnreadCount(root)).toBe(2);
    expect(selectToasts(root).map((n) => n.title)).toEqual(["first", "second"]);
  });

  it("keeps at most four toasts and can skip the toast", () => {
    const actions = Array.from({ length: 6 }, (_, i) => notify({ type: "info", title: `n${i}` }));
    const state = reduce([...actions, notify({ type: "info", title: "silent", toast: false })]);
    expect(state.toastIds).toHaveLength(4);
    expect(state.ids).toHaveLength(7);
  });

  it("markAllRead resets the unread counter; remove also drops the toast", () => {
    const added = notify({ type: "error", title: "x" });
    const state = reduce([added, markAllRead(), removeNotification(added.payload.id)]);
    expect(selectUnreadCount({ notifications: state })).toBe(0);
    expect(state.toastIds).toEqual([]);
    expect(state.ids).toEqual([]);
  });
});
