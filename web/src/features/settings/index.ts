/**
 * Public API of the `settings` feature (model side). Screens are exported from
 * `pages.ts` so that they can be lazy-loaded.
 */
export {
  settingsSlice,
  selectSettings,
  selectPreferences,
  selectDataMode,
  restoreSettings,
  initialSettings,
  SETTINGS_STORAGE_KEY,
  type SettingsState,
} from "./model/settings-slice";
export { registerSettingsListeners, type SettingsDeps, type MockNetworkControl } from "./model/listeners";
export { useApplyTheme } from "./hooks/useApplyTheme";
