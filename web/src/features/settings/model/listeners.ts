import { isAnyOf, type TypedStartListening } from "@reduxjs/toolkit";
import type { KeyValueStorage } from "@/shared/services";
import { mockNetworkChanged, settingsSlice, SETTINGS_STORAGE_KEY, type SettingsState } from "./settings-slice";

/** Port implemented by the mock backend (latency / failure injection, data reset). */
export interface MockNetworkControl {
  configure(options: { latencyMs: number; errorRate: number }): void;
  resetData(): void;
}

export interface SettingsDeps {
  storage: KeyValueStorage;
  mock?: MockNetworkControl;
}

type Root = { settings: SettingsState };

/**
 * Side effects of settings live in listeners, not in components or reducers:
 * - persist every change to storage;
 * - push mock network settings into the fake backend.
 */
export function registerSettingsListeners(
  startListening: TypedStartListening<Root>,
  deps: SettingsDeps,
) {
  startListening({
    predicate: (action) => action.type.startsWith(settingsSlice.name + "/"),
    effect: (_action, api) => deps.storage.set(SETTINGS_STORAGE_KEY, api.getState().settings),
  });
  startListening({
    matcher: isAnyOf(mockNetworkChanged, settingsSlice.actions.settingsReset),
    effect: (_action, api) => {
      const s = api.getState().settings;
      deps.mock?.configure({ latencyMs: s.mockLatencyMs, errorRate: s.mockErrorRate });
    },
  });
}
