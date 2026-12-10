import { lazy, Suspense } from "react";
import { Skeleton } from "../primitives";
import type { MapViewProps } from "./types";

export type { MapMarker, MapViewProps } from "./types";

// Leaflet is ~150 KB: load it only on screens that actually show a map.
const MapViewImpl = lazy(() => import("./MapView"));

export function MapView(props: MapViewProps) {
  return (
    <Suspense fallback={<Skeleton className={props.className ?? "h-80"} />}>
      <MapViewImpl {...props} />
    </Suspense>
  );
}
