import { createContext, useCallback, useContext, type ReactNode } from "react";
import { ASTANA_CENTER } from "../config/env";
import { formatDistance, type DistanceUnits } from "./format";

/**
 * User preferences consumed by many features (units, default radius, map centre).
 * The `settings` feature owns the state; the app layer bridges it into this
 * context, so other features read preferences without importing `settings`
 * (Context API used as a dependency-inversion seam).
 */
export interface Preferences {
  units: DistanceUnits;
  defaultRadiusM: number;
  mapCenter: { latitude: number; longitude: number };
}

export const DEFAULT_PREFERENCES: Preferences = {
  units: "auto",
  defaultRadiusM: 1000,
  mapCenter: ASTANA_CENTER,
};

const PreferencesContext = createContext<Preferences>(DEFAULT_PREFERENCES);

export function PreferencesProvider({
  value,
  children,
}: {
  value: Preferences;
  children: ReactNode;
}) {
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export const usePreferences = () => useContext(PreferencesContext);

export function useFormatDistance() {
  const { units } = usePreferences();
  return useCallback((meters: number | null | undefined) => formatDistance(meters, units), [units]);
}
