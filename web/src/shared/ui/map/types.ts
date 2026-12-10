import type { LatLon } from "../../lib/geo";

export interface MapMarker extends LatLon {
  id: string;
  label: string;
  rank?: number;
}

export interface MapViewProps {
  center: LatLon;
  markers: MapMarker[];
  /** Reference object of a spatial query (e.g. "AITU"). */
  anchor?: LatLon & { label: string };
  /** Search area. */
  circle?: LatLon & { radiusM: number };
  activeId?: string | null;
  onMarkerClick?: (id: string) => void;
  onMapClick?: (point: LatLon) => void;
  /** Map re-fits its bounds only when this key changes. */
  fitKey?: string;
  className?: string;
}
