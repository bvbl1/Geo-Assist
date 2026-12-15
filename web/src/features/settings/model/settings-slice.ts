import { createSelector, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { ASTANA_CENTER, env, type DataMode } from "@/shared/config/env";
import type { DistanceUnits, Preferences } from "@/shared/lib";

export type ThemePreference = "light" | "dark" | "system";

export interface SettingsState {
  theme: ThemePreference;
  units: DistanceUnits;
  defaultRadiusM: number;
  mapCenter: { latitude: number; longitude: number; label: string };
  dataMode: DataMode;
  mockLatencyMs: number;
  mockErrorRate: number;
}

export const initialSettings: SettingsState = {
  theme: "system",
  units: "auto",
  defaultRadiusM: 1000,
  mapCenter: { ...ASTANA_CENTER, label: "Байтерек" },
  dataMode: env.defaultDataMode,
  mockLatencyMs: 250,
  mockErrorRate: 0,
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export const settingsSlice = createSlice({
  name: "settings",
  initialState: initialSettings,
  reducers: {
    themeChanged: (s, a: PayloadAction<ThemePreference>) => void (s.theme = a.payload),
    unitsChanged: (s, a: PayloadAction<DistanceUnits>) => void (s.units = a.payload),
    defaultRadiusChanged: (s, a: PayloadAction<number>) => void (s.defaultRadiusM = clamp(Math.round(a.payload), 100, 50_000)),
    mapCenterChanged: (s, a: PayloadAction<SettingsState["mapCenter"]>) => void (s.mapCenter = a.payload),
    dataModeChanged: (s, a: PayloadAction<DataMode>) => void (s.dataMode = a.payload),
    mockNetworkChanged: (s, a: PayloadAction<{ latencyMs?: number; errorRate?: number }>) => {
      if (a.payload.latencyMs !== undefined) s.mockLatencyMs = clamp(a.payload.latencyMs, 0, 5000);
      if (a.payload.errorRate !== undefined) s.mockErrorRate = clamp(a.payload.errorRate, 0, 1);
    },
    settingsReset: () => initialSettings,
  },
  selectors: {
    selectSettings: (s) => s,
    selectTheme: (s) => s.theme,
    selectDataMode: (s) => s.dataMode,
    selectMockNetwork: (s) => ({ latencyMs: s.mockLatencyMs, errorRate: s.mockErrorRate }),
  },
});

export const {
  themeChanged,
  unitsChanged,
  defaultRadiusChanged,
  mapCenterChanged,
  dataModeChanged,
  mockNetworkChanged,
  settingsReset,
} = settingsSlice.actions;

export const { selectSettings, selectTheme, selectDataMode } = settingsSlice.selectors;

/** Memoised projection of settings into the cross-feature `Preferences` contract. */
export const selectPreferences = createSelector(
  [selectSettings],
  (s): Preferences => ({
    units: s.units,
    defaultRadiusM: s.defaultRadiusM,
    mapCenter: { latitude: s.mapCenter.latitude, longitude: s.mapCenter.longitude },
  }),
);

/** Merge persisted settings over defaults (ignores unknown/old keys). */
export function restoreSettings(saved: Partial<SettingsState> | null): SettingsState {
  if (!saved || typeof saved !== "object") return initialSettings;
  const s = { ...initialSettings };
  for (const key of Object.keys(initialSettings) as (keyof SettingsState)[])
    if (key in saved && typeof saved[key] === typeof initialSettings[key]) (s as Record<string, unknown>)[key] = saved[key];
  return s;
}

export const SETTINGS_STORAGE_KEY = "settings";
