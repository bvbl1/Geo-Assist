import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { usePreferences } from "@/shared/lib";
import { parseFilters, serializeFilters, toPlaceQuery, type ExploreFilters } from "../model/filters";

/** URL-backed filter state + the derived API query. */
export function useExploreFilters() {
  const [params, setParams] = useSearchParams();
  const prefs = usePreferences();
  const filters = useMemo(
    () => parseFilters(params, { radius: prefs.defaultRadiusM, ...prefs.mapCenter }),
    [params, prefs.defaultRadiusM, prefs.mapCenter],
  );
  const update = useCallback(
    (patch: Partial<ExploreFilters>, { resetPage = true } = {}) =>
      setParams(serializeFilters({ ...filters, ...(resetPage ? { page: 1 } : {}), ...patch }), { replace: false }),
    [filters, setParams],
  );
  const reset = useCallback(() => setParams(new URLSearchParams()), [setParams]);
  const query = useMemo(() => toPlaceQuery(filters), [filters]);
  return { filters, query, update, reset };
}
