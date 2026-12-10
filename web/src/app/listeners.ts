import { isRejectedWithValue } from "@reduxjs/toolkit";
import { baseApi, isAppError } from "@/shared/api";
import { registerSettingsListeners } from "@/features/settings";
import { notify, registerNotificationListeners } from "@/features/notifications";
import { clarificationRequested, dialogReset, registerAssistantListeners } from "@/features/assistant";
import { runFinished, runSuite } from "@/features/experiments";
import { loggedOut, sessionExpired } from "@/features/auth";
import type { Services } from "./composition";
import type { AppStartListening } from "./store";

/**
 * Cross-module wiring (mediator). Features publish events and never import each
 * other; this file decides who reacts to what:
 *
 *   experiments/runFinished          → notification + invalidate Analytics cache
 *   assistant/clarificationRequested → notification (only if user left the chat)
 *   api 401                          → auth/sessionExpired + notification
 *   api 5xx / network                → "server unavailable" notification (throttled)
 *   auth logout                      → clear server cache and the dialog
 */
export function registerAppListeners(startListening: AppStartListening, services: Services) {
  // Feature-owned side effects.
  registerSettingsListeners(startListening, services);
  registerNotificationListeners(startListening, services);
  registerAssistantListeners(startListening);

  startListening({
    actionCreator: runFinished,
    effect: ({ payload }, api) => {
      const rate = payload.passed / payload.total;
      api.dispatch(
        notify({
          type: rate >= 0.85 ? "success" : "warning",
          title: `Прогон завершён: ${payload.passed}/${payload.total} пройдено`,
          body: payload.suiteName,
          link: `/experiments/${payload.suiteId}/runs/${payload.runId}`,
        }),
      );
      api.dispatch(baseApi.util.invalidateTags(["Analytics"]));
    },
  });

  startListening({
    actionCreator: runSuite.rejected,
    effect: ({ payload, meta }, api) => {
      if (meta.condition || meta.aborted || payload?.code === "ABORTED") return;
      api.dispatch(notify({ type: "error", title: "Прогон прерван", body: payload?.message }));
    },
  });

  startListening({
    actionCreator: clarificationRequested,
    effect: ({ payload }, api) => {
      if (window.location.pathname.startsWith("/assistant")) return;
      api.dispatch(notify({ type: "info", title: "Ассистент ждёт уточнения", body: payload.question, link: "/assistant" }));
    },
  });

  let lastOutageAt = 0;
  startListening({
    matcher: isRejectedWithValue,
    effect: (action, api) => {
      const error = action.payload;
      if (!isAppError(error)) return;
      const endpoint = (action.meta as { arg?: { endpointName?: string } }).arg?.endpointName;
      if (error.status === 401 && endpoint !== "getMe" && endpoint !== "login") {
        if (api.getState().session.status === "authenticated") {
          api.dispatch(sessionExpired());
          api.dispatch(notify({ type: "warning", title: "Сессия истекла", body: "Войдите снова.", link: "/login" }));
        }
        return;
      }
      if ((error.status === 0 && error.code !== "ABORTED") || error.status >= 500) {
        const now = services.clock.now();
        if (now - lastOutageAt < 10_000) return;
        lastOutageAt = now;
        api.dispatch(notify({ type: "error", title: "Сервер недоступен", body: `${error.message} (${error.code})` }));
      }
    },
  });

  startListening({
    matcher: loggedOut,
    effect: (_action, api) => {
      api.dispatch(baseApi.util.resetApiState());
      api.dispatch(dialogReset());
    },
  });
}
