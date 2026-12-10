import { combineSlices, configureStore, createListenerMiddleware, type TypedStartListening } from "@reduxjs/toolkit";
import { baseApi } from "@/shared/api";
import { settingsSlice } from "@/features/settings";
import { sessionSlice } from "@/features/auth";
import { notificationsSlice } from "@/features/notifications";
import { assistantSlice } from "@/features/assistant";
import { runSlice } from "@/features/experiments";
import type { Services } from "./composition";
import { registerAppListeners } from "./listeners";

/**
 * Global state = RTK Query cache (`api`, server state) + small client-state slices,
 * each owned by one feature. combineSlices derives the RootState type from them.
 */
export const rootReducer = combineSlices(baseApi, settingsSlice, sessionSlice, notificationsSlice, assistantSlice, runSlice);

export type RootState = ReturnType<typeof rootReducer>;

export function makeStore(services: Services, preloadedState?: Partial<RootState>) {
  const listener = createListenerMiddleware({ extra: services });
  const store = configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) =>
      getDefault({ thunk: { extraArgument: services } })
        .prepend(listener.middleware)
        .concat(baseApi.middleware),
  });
  registerAppListeners(listener.startListening as AppStartListening, services);
  return store;
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];
export type AppStartListening = TypedStartListening<RootState, AppDispatch, Services>;
