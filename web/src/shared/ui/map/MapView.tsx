import { useEffect, useMemo, useState } from "react";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { env } from "../../config/env";
import type { LatLon } from "../../lib/geo";
import type { MapViewProps } from "./types";

const toLatLng = (p: LatLon): [number, number] => [p.latitude, p.longitude];

const anchorIcon = L.divIcon({
  className: "",
  html: '<div class="ga-anchor-pin"><span></span></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

function Viewport({ center, circle, markers, fitKey }: Pick<MapViewProps, "center" | "circle" | "markers" | "fitKey">) {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 50);
    return () => clearTimeout(t);
  }, [map]);
  useEffect(() => {
    const points: [number, number][] = markers.map((m) => toLatLng(m));
    if (circle) {
      const bounds = L.latLng(toLatLng(circle)).toBounds(circle.radiusM * 2);
      points.forEach((p) => bounds.extend(p));
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 16 });
    } else if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 15 });
    } else {
      map.setView(toLatLng(center), map.getZoom());
    }
    // fitKey changes when the query changes; we intentionally do not refit on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, map]);
  return null;
}

function ClickHandler({ onMapClick }: { onMapClick?: (p: LatLon) => void }) {
  useMapEvents({ click: (e) => onMapClick?.({ latitude: e.latlng.lat, longitude: e.latlng.lng }) });
  return null;
}

/** Presentational map: everything it shows comes in through props. */
export default function MapView({
  center,
  markers,
  anchor,
  circle,
  activeId,
  onMarkerClick,
  onMapClick,
  fitKey,
  className,
}: MapViewProps) {
  const [tileError, setTileError] = useState(false);
  const key = useMemo(() => fitKey ?? markers.map((m) => m.id).join(","), [fitKey, markers]);
  return (
    <div className={"relative isolate overflow-hidden " + (className ?? "h-80")}>
      {tileError && (
        <div role="status" className="absolute inset-x-2 top-2 z-[500] rounded-md bg-warn-soft px-3 py-2 text-xs text-warn">
          Подложка карты недоступна — точки и список продолжают работать.
        </div>
      )}
      <MapContainer center={toLatLng(center)} zoom={13} scrollWheelZoom className="h-full w-full">
        <TileLayer
          url={env.tileUrl}
          attribution={env.tileAttribution}
          eventHandlers={{ tileerror: () => setTileError(true) }}
        />
        <Viewport center={center} circle={circle} markers={markers} fitKey={key} />
        <ClickHandler onMapClick={onMapClick} />
        {circle && (
          <Circle
            center={toLatLng(circle)}
            radius={circle.radiusM}
            pathOptions={{ color: "#0f8a72", weight: 1.5, fillOpacity: 0.07, dashArray: "4 4" }}
          />
        )}
        {anchor && (
          <Marker position={toLatLng(anchor)} icon={anchorIcon}>
            <Tooltip direction="top" offset={[0, -26]} permanent={false}>
              {anchor.label}
            </Tooltip>
          </Marker>
        )}
        {markers.map((m) => (
          <CircleMarker
            key={m.id}
            center={toLatLng(m)}
            radius={m.id === activeId ? 10 : 7}
            eventHandlers={{ click: () => onMarkerClick?.(m.id) }}
            pathOptions={{
              color: "#fff",
              weight: 2,
              fillColor: m.id === activeId ? "#e0742c" : "#0f8a72",
              fillOpacity: 1,
            }}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              {m.rank ? `${m.rank}. ` : ""}
              {m.label}
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
